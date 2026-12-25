/**
 * Thin vault client over `fetch` with an injectable transport (#677).
 *
 * Auth: the caller supplies the bearer token through `getToken`. The SDK
 * neither stores nor logs it. Browser apps that use the BFF session model
 * can omit `getToken` and point `baseUrl` at the BFF prefix; the cookie
 * is sent with `credentials: "same-origin"`.
 *
 * Time budget: every request carries `timeoutMs` (default 10s). The budget
 * bounds the whole request — headers, body read, and any retry sleeps — so a
 * hung backend surfaces as a `transport` VaultSdkError instead of blocking
 * the caller forever.
 */

import { httpError, timeoutError, VaultSdkError } from "./errors";
import type { DepositResult, VaultDetail, VaultSummary, WithdrawResult } from "./types";
import {
  assertAmountPrecision,
  parseDepositResult,
  parseVaultDetail,
  parseVaultSummaries,
  parseWithdrawResult,
} from "./validate";

/** Per-request time budget. Covers the response body read as well as the headers. */
export const DEFAULT_VAULT_TIMEOUT_MS = 10_000;

export interface VaultClientOptions {
  /** Origin or path prefix that serves `/api/v1/vaults`, without a trailing slash. */
  baseUrl: string;
  /** Returns the bearer token for a request. Called per request; never cached by the SDK. */
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  /** Replaces the default fetch transport, e.g. with a fake in unit tests or the e2e mock backend. */
  transport?: VaultTransport;
  /** Per-request timeout in milliseconds. Defaults to `DEFAULT_VAULT_TIMEOUT_MS`. */
  timeoutMs?: number;
}

export interface VaultTransportRequest {
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  /** Aborted when the request times out; custom transports should forward it to their I/O. */
  signal?: AbortSignal;
}

export interface VaultTransportResponse {
  status: number;
  /** HTTP status text, used in error messages when the body has no `message`. */
  statusText?: string;
  /** Parsed JSON body, or `undefined` when the body is empty or not JSON. */
  body: unknown;
  /** Raw `Content-Type` header of the response, when the transport can observe it. */
  contentType?: string;
  /** Raw response body text, used for the bounded snippet in non-JSON error messages. */
  bodyText?: string;
}

export type VaultTransport = (request: VaultTransportRequest) => Promise<VaultTransportResponse>;

/** Typed client for the vault REST contract. Construct directly or via {@link createVaultClient}. */
export class VaultClient {
  private readonly baseUrl: string;
  private readonly tokenSupplier: VaultClientOptions["getToken"];
  private readonly transport: VaultTransport;
  private readonly timeoutMs: number;

  constructor(options: VaultClientOptions) {
    if (typeof options?.baseUrl !== "string" || options.baseUrl.trim() === "") {
      throw new VaultSdkError("validation", "baseUrl must be a non-empty string");
    }
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    const timeoutMs = options.timeoutMs ?? DEFAULT_VAULT_TIMEOUT_MS;
    assertPositive(timeoutMs, "timeoutMs");
    this.timeoutMs = timeoutMs;
    this.tokenSupplier = options.getToken;
    this.transport = options.transport ?? createDefaultTransport(timeoutMs);
  }

  /** Raw GET against `${baseUrl}${path}`; resolves to the checked JSON body. */
  async request(path: string): Promise<unknown> {
    return checkedResponse(await this.send("GET", path));
  }

  async listVaults(): Promise<VaultSummary[]> {
    return parseVaultSummaries(checkedResponse(await this.send("GET", "/api/v1/vaults")), "VaultSummary[]");
  }

  /** Resolves `null` when the vault does not exist. */
  async getVault(id: string): Promise<VaultDetail | null> {
    const res = await this.send("GET", vaultPath(id));
    if (res.status === 404) return null;
    return parseVaultDetail(checkedResponse(res), "VaultDetail");
  }

  async deposit(id: string, amount: number): Promise<DepositResult> {
    assertPositive(amount, "amount");
    assertAmountPrecision(amount, "amount");
    const res = await this.send("POST", `${vaultPath(id)}/deposit`, { amount });
    return parseDepositResult(checkedResponse(res), "DepositResult");
  }

  async withdraw(id: string, shares: number): Promise<WithdrawResult> {
    assertPositive(shares, "shares");
    assertAmountPrecision(shares, "shares");
    const res = await this.send("POST", `${vaultPath(id)}/withdraw`, { shares });
    return parseWithdrawResult(checkedResponse(res), "WithdrawResult");
  }

  /**
   * Sends one request, retrying GETs on transient failures. The `timeoutMs`
   * budget is a deadline across all attempts (fetch aborts and retry sleeps),
   * so the caller is never blocked beyond it (#677).
   */
  private async send(method: "GET" | "POST", path: string, body?: unknown): Promise<VaultTransportResponse> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    const token = await this.tokenSupplier?.();
    if (token) headers.authorization = `Bearer ${token}`;
    // Only GETs are retried: the SDK cannot know whether a POST was applied, so a write is sent once.
    const maxRetries = method === "GET" ? RETRY_DELAYS_MS.length : 0;
    const deadline = Date.now() + this.timeoutMs;
    for (let attempt = 0; ; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw timeoutError(this.timeoutMs);
      const signal = AbortSignal.timeout(remaining);
      try {
        const res = await this.transport({ method, url: `${this.baseUrl}${path}`, headers, body, signal });
        if (attempt < maxRetries && RETRYABLE_STATUSES.has(res.status)) {
          await sleep(boundedDelay(RETRY_DELAYS_MS[attempt], deadline));
          continue;
        }
        return res;
      } catch (cause) {
        if (cause instanceof VaultSdkError) throw cause;
        if (isAbortError(cause)) throw timeoutError(this.timeoutMs, cause);
        // A network error before any response is retried like a 5xx; 4xx responses never reach here.
        if (attempt < maxRetries) {
          await sleep(boundedDelay(RETRY_DELAYS_MS[attempt], deadline));
          continue;
        }
        throw new VaultSdkError("transport", "Vault API request could not be completed", { cause });
      }
    }
  }
}

/** Convenience factory kept for the README quickstart; identical to `new VaultClient(options)`. */
export function createVaultClient(options: VaultClientOptions): VaultClient {
  return new VaultClient(options);
}

// ── Internals ─────────────────────────────────────────────────────────────────

/** Caps a retry backoff so it never pushes the request past its deadline. */
function boundedDelay(delayMs: number, deadline: number): number {
  return Math.max(Math.min(delayMs, deadline - Date.now() - 1), 0);
}

/** Statuses that are worth retrying for a GET: the backend or a proxy in front of it hiccuped. */
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

/** Waits before the first and second retry. At most two retries, so a caller is never blocked long. */
const RETRY_DELAYS_MS = [100, 300];

/** Matches README "about 200 characters" for the non-JSON body snippet in error messages. */
const BODY_SNIPPET_LIMIT = 200;

function snippet(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > BODY_SNIPPET_LIMIT ? `${trimmed.slice(0, BODY_SNIPPET_LIMIT)}…` : trimmed;
}

function sleep(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function assertPositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new VaultSdkError("validation", `${name} must be a positive finite number`);
  }
}

function vaultPath(id: string): string {
  if (!id) throw new VaultSdkError("validation", "vault id must be a non-empty string");
  return `/api/v1/vaults/${encodeURIComponent(id)}`;
}

function isAbortError(cause: unknown): boolean {
  if (typeof cause !== "object" || cause === null) return false;
  const name = (cause as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/**
 * Merges the per-request timeout signal with any caller-provided signal,
 * preferring `AbortSignal.any` and falling back to manual propagation so the
 * abort reason (and therefore the timeout classification) is preserved.
 */
function combinedSignal(timeoutSignal: AbortSignal, caller?: AbortSignal): AbortSignal {
  if (!caller) return timeoutSignal;
  const any = (AbortSignal as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
  if (typeof any === "function") return any.call(AbortSignal, [timeoutSignal, caller]);
  const controller = new AbortController();
  const propagate = (source: AbortSignal) => () => {
    controller.abort(source.reason);
    for (const s of [timeoutSignal, caller]) {
      s.removeEventListener("abort", propagate(s));
    }
  };
  for (const s of [timeoutSignal, caller]) {
    if (s.aborted) {
      controller.abort(s.reason);
      return controller.signal;
    }
    s.addEventListener("abort", propagate(s), { once: true });
  }
  return controller.signal;
}


function isJsonContentType(contentType: string): boolean {
  const mime = contentType.split(";")[0].trim().toLowerCase();
  return mime === "application/json" || mime.endsWith("+json");
}

function parseJson(text: string, status: number): unknown {
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new VaultSdkError("validation", `Vault API returned a non-JSON body (HTTP ${status}): ${snippet(text)}`, {
      status,
      cause,
    });
  }
}

/**
 * Parse Retry-After (RFC 7231 section 7.1.3): delay-seconds or HTTP-date.
 * Returns the delay in milliseconds, or null when absent or unparseable.
 */
function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  const seconds = parseInt(trimmed, 10);
  if (!isNaN(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  const date = new Date(trimmed);
  if (!isNaN(date.getTime())) {
    const delayMs = date.getTime() - Date.now();
    if (delayMs > 0) return Math.min(delayMs, 30_000);
  }
  return null;
}

function errorField(body: unknown, field: "code" | "message"): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const value = (body as Record<string, unknown>)[field];
  return typeof value === "string" ? value : undefined;
}

/** Turns a response into the parsed body, or throws the taxonomy error for its failure mode. */
function checkedResponse(res: VaultTransportResponse): unknown {
  if (res.contentType !== undefined && !isJsonContentType(res.contentType)) {
    // e.g. an HTML gateway error page: never mistake it for a contract violation.
    throw httpError(
      res.status,
      errorField(res.body, "code"),
      `content-type ${res.contentType}, body snippet ${snippet(res.bodyText ?? "")}`,
    );
  }
  if (res.status < 200 || res.status > 299) {
    throw httpError(res.status, errorField(res.body, "code"), errorField(res.body, "message") ?? res.statusText);
  }
  return res.body;
}

/**
 * Default fetch transport. Bounds every attempt (and 429 Retry-After backoff)
 * by the same per-request deadline, so a hung backend aborts within the
 * caller's timeout instead of blocking forever (#677).
 */
function createDefaultTransport(timeoutMs: number): VaultTransport {
  return async ({ method, url, headers, body, signal }) => {
    const deadline = Date.now() + timeoutMs;
    const maxAttempts = 3;
    let last: VaultTransportResponse | undefined;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw timeoutError(timeoutMs);
      const timeoutSignal = combinedSignal(AbortSignal.timeout(remaining), signal);
      try {
        const res = await fetch(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          credentials: "same-origin",
          signal: timeoutSignal,
        });
        const contentType = res.headers.get("content-type") ?? undefined;
        const bodyText = await res.text();
        last = {
          status: res.status,
          statusText: res.statusText,
          contentType,
          bodyText,
          body:
            bodyText && (contentType === undefined || isJsonContentType(contentType))
              ? parseJson(bodyText, res.status)
              : undefined,
        };
        // Rate-limited: back off once per Retry-After, but only while the budget allows.
        if (res.status === 429 && attempt < maxAttempts - 1) {
          const retryAfterMs = parseRetryAfter(res.headers.get("retry-after"));
          if (retryAfterMs !== null && retryAfterMs > 0) {
            const delay = Math.min(retryAfterMs, deadline - Date.now() - 1);
            if (delay > 0) {
              await sleep(delay);
              continue;
            }
          }
        }
        return last;
      } catch (cause) {
        if (isAbortError(cause)) throw timeoutError(timeoutMs, cause);
        throw cause;
      }
    }
    // Attempts exhausted (persistent 429 backoff): surface the real response.
    return last as VaultTransportResponse;
  };
}
