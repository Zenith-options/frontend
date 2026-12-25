// Backend-for-frontend proxy (#118). Every authed backend call from the
// browser comes through here. The bearer token is attached server-side from
// the encrypted httpOnly session cookie. Only allowlisted paths and methods
// are proxied (src/lib/bff/allowlist.ts), and request and response bodies
// are streamed through.
//
// Latency attribution (#674): every proxied request emits one structured
// info-level log line with the upstream duration (parsed from the
// Server-Timing header the handler sets) and the total route duration, so a
// slow page can be attributed to the backend or to the proxy from logs alone.
import { proxy } from "../../../../lib/bff/handlers";
import { logger } from "../../../../lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> | { path: string[] } };

/** Extracts the `upstream;dur=<ms>` metric the proxy handler reports per request. */
function upstreamDurMs(res: Response): number | undefined {
  const header = res.headers.get("server-timing");
  if (!header) return undefined;
  const match = /upstream;dur=([0-9.]+)/.exec(header);
  return match ? Number.parseFloat(match[1]) : undefined;
}

async function handle(req: Request, { params }: Ctx): Promise<Response> {
  const { path } = await params;
  const segments = path ?? [];
  // Upstream URL path without the query string.
  const upstreamPath = `/${segments.join("/")}`;
  const startedAt = Date.now();

  try {
    const res = await proxy(req, segments);
    const totalMs = Date.now() - startedAt;
    const upstreamMs = upstreamDurMs(res);
    if (res.status >= 500) {
      logger.error("bff proxy upstream failure", {
        path: upstreamPath,
        method: req.method,
        status: res.status,
        upstreamMs,
        totalMs,
      });
    } else {
      logger.info("bff proxy request", {
        path: upstreamPath,
        method: req.method,
        status: res.status,
        upstreamMs,
        totalMs,
        proxyMs: upstreamMs === undefined ? undefined : Math.max(totalMs - upstreamMs, 0),
      });
    }
    return res;
  } catch (err) {
    logger.error("bff proxy upstream failure", {
      path: upstreamPath,
      method: req.method,
      errorClass: err instanceof Error ? err.name : typeof err,
      totalMs: Date.now() - startedAt,
    });
    return new Response(JSON.stringify({ error: "Bad Gateway" }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
