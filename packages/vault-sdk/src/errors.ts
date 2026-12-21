/**
 * Error taxonomy for the vault SDK.
 *
 * - `validation`     bad input from the caller, or a response that does not match the contract
 * - `capacity`       the vault or the account hit a limit (HTTP 402)
 * - `queue_conflict` the request conflicts with the epoch queue state (HTTP 409)
 * - `http`           any other non-2xx response
 * - `transport`      the request never produced an HTTP response (network failure, abort)
 *
 * HTTP error messages append the backend's `message` (or the status text when the
 * body has none). They never include the request body or auth headers.
 */

export type VaultErrorKind = "validation" | "capacity" | "queue_conflict" | "http" | "transport";

export interface VaultErrorOptions {
  status?: number;
  /** Machine-readable `code` from the backend error body, when present. */
  code?: string;
  /** Parsed `Retry-After` header in seconds, when present and parseable. */
  retryAfter?: number;
  cause?: unknown;
}

const VAULT_SDK_ERROR_BRAND = "vault-sdk-error";

export class VaultSdkError extends Error {
  readonly kind: VaultErrorKind;
  readonly status?: number;
  readonly code?: string;
  readonly retryAfter?: number;
  readonly cause?: unknown;
  /** Stable discriminant used by {@link isVaultSdkError} across module boundaries. */
  readonly isVaultSdkError: true = true;
  readonly errorBrand: typeof VAULT_SDK_ERROR_BRAND = VAULT_SDK_ERROR_BRAND;

  constructor(kind: VaultErrorKind, message: string, options: VaultErrorOptions = {}) {
    super(message);
    this.name = "VaultSdkError";
    this.kind = kind;
    this.status = options.status;
    this.code = options.code;
    this.retryAfter = options.retryAfter;
    this.cause = options.cause;
  }
}

/** Parses a `Retry-After` header value into seconds. Returns `undefined` when absent or unparseable. */
export function parseRetryAfter(value: string | null | undefined): number | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? seconds : undefined;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  const seconds = Math.max(0, (date - Date.now()) / 1000);
  return Number.isFinite(seconds) ? seconds : undefined;
}

/**
 * Narrows an unknown value to a {@link VaultSdkError} using a stable discriminant
 * property rather than `instanceof`, so it works across bundling and duplicate installs.
 */
export function isVaultSdkError(error: unknown): error is VaultSdkError {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { isVaultSdkError?: unknown; errorBrand?: unknown; kind?: unknown };
  return (
    candidate.isVaultSdkError === true &&
    candidate.errorBrand === VAULT_SDK_ERROR_BRAND &&
    typeof candidate.kind === "string"
  );
}

/** Maps a non-2xx HTTP status to the SDK error taxonomy. `detail` is the backend message or status text. */
export function httpError(status: number, code?: string, detail?: string, retryAfter?: number): VaultSdkError {
  const options = { status, code, retryAfter };
  const suffix = detail ? `: ${detail}` : "";
  if (status === 402) return new VaultSdkError("capacity", `Vault capacity or limit rejected the request (HTTP ${status})${suffix}`, options);
  if (status === 409) return new VaultSdkError("queue_conflict", `Vault queue state conflicts with the request (HTTP ${status})${suffix}`, options);
  if (status === 400 || status === 422) return new VaultSdkError("validation", `Vault API rejected the request (HTTP ${status})${suffix}`, options);
  if (status === 429) return new VaultSdkError("http", `Vault API rate limit exceeded (HTTP ${status})${suffix}`, options);
  return new VaultSdkError("http", `Vault API request failed (HTTP ${status})${suffix}`, options);
}
