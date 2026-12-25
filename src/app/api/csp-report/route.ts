// CSP violation sink (#117). Browsers POST here via `report-uri` (the legacy
// application/csp-report format) and the Reporting API's `report-to`
// (application/reports+json). Violations are normalised, de-noised, and
// forwarded to monitoring. During the report-only rollout this is the
// signal used to decide when to flip CSP_MODE=enforce.
//
// Rejected bodies (#676): anything that cannot be parsed or does not match a
// known report shape is answered with 400 and a single structured warning
// that states the rejection reason. The raw body is never echoed (it may
// contain page URLs or samples), so triage can tell malformed reports apart
// from accepted ones without leaking report content.
import { NextResponse } from "next/server";
import { captureMessage } from "../../../lib/monitoring";
import { normalizeReports } from "../../../lib/security/cspReport";
import { logger } from "../../../lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 64 * 1024;
// Cap on reports processed per request (#429). A single Reporting API POST can
// batch many violations; anything beyond this is silently dropped so one
// request cannot flood logs/monitoring. Single-object payloads are unaffected.
const MAX_REPORTS_PER_REQUEST = 20;
// `report-uri` POSTs use application/csp-report; the Reporting API's
// `report-to` delivery uses application/reports+json.
const ACCEPTED_TYPES = new Set(["application/csp-report", "application/reports+json"]);
// Browser extensions inject scripts into every page. Their violations are
// noise, not attacks on us.
const EXTENSION_SCHEMES = /^(chrome|moz|safari|safari-web)-extension:/;

/** Strips query strings and fragments (may carry user data) before logging. */
function redact(uri: string): string {
  try {
    const u = new URL(uri);
    return `${u.origin}${u.pathname}`;
  } catch {
    return uri; // "inline", "eval", "self", ...
  }
}

export async function POST(req: Request): Promise<Response> {
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!ACCEPTED_TYPES.has(type)) return new Response("Unsupported Media Type", { status: 415 });

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES) return new Response(null, { status: 413 });

  let body: unknown;
  let rawText: string;
  try {
    rawText = await req.text();
  } catch (err) {
    // The stream itself failed (truncated upload, client disconnect).
    logger.warn("csp report rejected: request body could not be read", {
      reason: err instanceof Error ? err.name : "unknown error",
    });
    return NextResponse.json({ error: "body could not be read" }, { status: 400 });
  }
  if (rawText.length > MAX_BYTES) return new Response(null, { status: 413 });

  try {
    body = JSON.parse(rawText);
  } catch (err) {
    // Malformed/truncated JSON: record why it was rejected without echoing the body.
    logger.warn("csp report rejected: body is not valid JSON", {
      reason: err instanceof Error ? err.name : "unknown error",
      parseError: err instanceof Error ? err.message : undefined,
    });
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const violations = normalizeReports(body);
  if (violations.length === 0 && body !== null && typeof body === "object") {
    // Body parsed as JSON but matched neither the Reporting API array format
    // nor the legacy csp-report object format.
    const shape = Array.isArray(body) ? "array" : "object";
    logger.warn("csp report rejected: unrecognised report shape", { shape });
    return NextResponse.json({ error: "unrecognised report shape" }, { status: 400 });
  }
  for (const v of violations.slice(0, MAX_REPORTS_PER_REQUEST)) {
    if (EXTENSION_SCHEMES.test(v.blockedUri) || EXTENSION_SCHEMES.test(v.sourceFile ?? "")) continue;
    const summary = `csp-violation ${v.disposition || "?"} ${v.directive} blocked=${redact(v.blockedUri)} doc=${redact(v.documentUri)}`;
    logger.info("csp report accepted", {
      directive: v.directive,
      disposition: v.disposition,
      blockedUri: redact(v.blockedUri),
      documentUri: redact(v.documentUri),
      sourceFile: v.sourceFile ? redact(v.sourceFile) : undefined,
      line: v.line,
    });
    void captureMessage(summary, v.disposition === "enforce" ? "error" : "warning");
  }
  return new Response(null, { status: 204 });
}
