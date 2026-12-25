// Runtime configuration endpoint. Returns the small set of NEXT_PUBLIC_* vars
// that must be overridable at container start time without a rebuild.
// See docs/self-hosting.md for the full list and usage pattern.
//
// When RUNTIME_CONFIG_URL is set the values come from that upstream source
// (e.g. a secrets manager sidecar or a configuration service).  On fetch
// failure the route returns 502 so the client can distinguish a missing config
// from a valid empty one.  Without the env var the values are read directly
// from process.env, which is always available server-side.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RUNTIME_CONFIG_URL = process.env.RUNTIME_CONFIG_URL ?? null;

// Allowlist of keys the client actually reads from this endpoint.
// Anything else (internal/deployment keys) must never be serialised to the browser.
const ALLOWED_KEYS = ["apiUrl", "rpcUrl", "network", "contractId"] as const;

type RuntimeConfigResponse = Record<(typeof ALLOWED_KEYS)[number], string>;

function pickAllowedKeys(source: unknown): Partial<RuntimeConfigResponse> {
  const result: Partial<RuntimeConfigResponse> = {};
  if (!source || typeof source !== "object") {
    return result;
  }
  const record = source as Record<string, unknown>;
  for (const key of ALLOWED_KEYS) {
    const value = record[key];
    if (typeof value === "string") {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Response contract for GET /api/runtime-config.
 *
 * Keys:
 * - apiUrl     (public)   Base URL of the backend API, consumed by the browser.
 * - rpcUrl     (public)   Stellar/Soroban RPC endpoint, consumed by the browser.
 * - network    (public)   Stellar network name (e.g. "testnet"), consumed by the browser.
 * - contractId (public)   Deployed contract identifier, consumed by the browser.
 *
 * All keys are browser-facing (NEXT_PUBLIC_* equivalents). Any key added here
 * must also be wired up in src/env.ts.
 */
export interface RuntimeConfig {
  apiUrl: string;
  rpcUrl: string;
  network: string;
  contractId: string;

export async function GET(): Promise<Response> {
  if (RUNTIME_CONFIG_URL) {
    let res: Response;
    try {
      res = await fetch(RUNTIME_CONFIG_URL, { cache: "no-store" });
    } catch (err) {
      console.error("[runtime-config] upstream fetch failed:", err);
      return Response.json(
        { error: "upstream_unavailable", message: "Could not reach the configuration backend" },
        { status: 502 }
      );
    }

    if (!res.ok) {
      console.error(`[runtime-config] upstream returned ${res.status}`);
      return Response.json(
        { error: "upstream_error", message: `Configuration backend returned ${res.status}` },
        { status: 502 }
      );
    }

    let data: unknown;
    try {
      data = await res.json();
    } catch (err) {
      console.error("[runtime-config] upstream response was not valid JSON:", err);
      return Response.json(
        { error: "upstream_invalid", message: "Configuration backend returned non-JSON" },
        { status: 502 }
      );
    }

    return Response.json(pickAllowedKeys(data), {
      headers: { "cache-control": "no-store" },
    });
  }

  // No upstream — read directly from process.env.
  // Keys are aligned with what src/env.ts and the client components consume.
const config: RuntimeConfig = {
    apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8081",
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? "https://soroban-testnet.stellar.org",
    network: process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? process.env.NEXT_PUBLIC_NETWORK ?? "testnet",
    contractId: process.env.NEXT_PUBLIC_CONTRACT_ID ?? "",
  };
  return Response.json(pickAllowedKeys(config), {
    headers: { "cache-control": "no-store" },
  });
}
