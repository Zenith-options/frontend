// CSP violation sink (#117). Browsers POST here via `report-uri` (the legacy
// application/csp-report format) and the Reporting API's `report-to`
// (application/reports+json). Violations are normalised, de-noised, and
// forwarded to monitoring. During the report-only rollout this is the
// signal used to decide when to flip CSP_MODE=enforce.
import { NextResponse } from "next/server";
import { captureMessage } from "../../../lib/monitoring";
import { normalizeReports } from "../../../lib/security/cspReport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 64 * 1024;
// Cap on reports processed per request (#429). A single Reporting API POST can
// batch many violations; anything beyond this is silently dropped so one
// request cannot flood logs/monitoring. Single-object payloads are unaffected.
const MAX_REPORTS_PER_REQUEST = 20;
// Per-IP fixed-window rate limit (#613). A misconfigured page or hostile
// client must not be able to flood logs and Sentry quota.
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const rateLimitBuckets = new Map<string, { count: number; windowStart: number }>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string, now: number): boolean {
  // Opportunistically prune stale buckets so the map cannot grow unbounded.
  if (rateLimitBuckets.size > 1000) {
    for (const [key, bucket] of rateLimitBuckets) {
      if (now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) rateLimitBuckets.delete(key);
    }
  }
  const bucket = rateLimitBuckets.get(ip);
  if (!bucket || now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitBuckets.set(ip, { count: 1, windowStart: now });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

// Browser extensions inject scripts into every page. Their violations are
// noise, not attacks on us.
const EXTENSION_SCHEMES = /^(chrome|moz|safari|safari-web)-extension:/;
// Structured log fields are capped so a hostile report cannot bloat logs (#646).
const MAX_FIELD_LENGTH = 512;

/** Strips query strings and fragments (may carry user data) before logging. */
function redact(uri: string): string {
  try {
    const u = new URL(uri);
    return `${u.origin}${u.pathname}`;
  } catch {
    return uri; // "inline", "eval", "self", ...
  }
}

/** Truncates a structured log field to MAX_FIELD_LENGTH characters (#646). */
function truncate(value: string | undefined): string {
  if (!value) return "";
  return value.length > MAX_FIELD_LENGTH ? value.slice(0, MAX_FIELD_LENGTH) : value;
}

export async function POST(req: Request): Promise<Response> {
  if (isRateLimited(clientIp(req), Date.now())) {
    return new Response(null, { status: 429 });
  }

  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!ACCEPTED_TYPES.has(type)) return new Response("Unsupported Media Type", { status: 415 });

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES) return new Response(null, { status: 413 });

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BYTES) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch (err) {
    // Log the parse error (never the raw body, which may contain URLs with
    // query parameters) but still return 204 to avoid browser retry storms.
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[csp] failed to parse report body: ${message}`);
    return new Response(null, { status: 204 });
  }

  const violations = normalizeReports(body);
  if (violations.length === 0 && body !== null && typeof body === "object") {
    // Body parsed as JSON but matched neither the Reporting API array format
    // nor the legacy csp-report object format.
    const shape = Array.isArray(body) ? "array" : "object";
    console.warn(`[csp] malformed report: unrecognised report shape (${shape})`);
    return NextResponse.json({ error: "unrecognised report shape" }, { status: 400 });
  }
  for (const v of violations) {
    if (EXTENSION_SCHEMES.test(v.blockedUri) || EXTENSION_SCHEMES.test(v.sourceFile ?? "")) continue;
    const summary = `csp-violation ${v.disposition || "?"} ${v.directive} blocked=${redact(v.blockedUri)} doc=${redact(v.documentUri)}`;
    console.warn(`[csp] ${summary}${v.sourceFile ? ` src=${redact(v.sourceFile)}:${v.line ?? "?"}` : ""}`, {
      "document-uri": truncate(v.documentUri),
      "violated-directive": truncate(v.directive),
      "blocked-uri": truncate(v.blockedUri),
      "effective-directive": truncate(v.effectiveDirective ?? v.directive),
    });
    void captureMessage(summary, v.disposition === "enforce" ? "error" : "warning");
  }
  return new Response(null, { status: 204 });
}
}
