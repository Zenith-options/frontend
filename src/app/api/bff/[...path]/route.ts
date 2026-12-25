// Backend-for-frontend proxy (#118). Every authed backend call from the
// browser comes through here. The bearer token is attached server-side from
// the encrypted httpOnly session cookie. Only allowlisted paths and methods
// are proxied (src/lib/bff/allowlist.ts), and request and response bodies
// are streamed through.
import { proxy } from "../../../../lib/bff/handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> | { path: string[] } };

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD"]);

// Structured logger convention used across the repo: a single JSON line on
// stderr so it is picked up by the platform log collector.
function logUpstreamFailure(entry: {
  path: string;
  elapsedMs: number;
  status?: number;
  errorClass?: string;
}): void {
  const line = JSON.stringify({
    level: "error",
    msg: "bff proxy upstream failure",
    ...entry,
  });
  process.stderr.write(`${line}\n`);
}

async function handle(req: Request, { params }: Ctx): Promise<Response> {
  const { path } = await params;
  const segments = path ?? [];
  const method = req.method.toUpperCase();
  const allowRetry = IDEMPOTENT_METHODS.has(method);
  // Upstream URL path without the query string.
  const upstreamPath = `/${segments.join("/")}`;
  const startedAt = Date.now();

  try {
    const res = await proxy(req, segments, { retryOn5xx: allowRetry });
    if (res.status >= 500) {
      logUpstreamFailure({
        path: upstreamPath,
        elapsedMs: Date.now() - startedAt,
        status: res.status,
      });
    }
    return res;
  } catch (err) {
    logUpstreamFailure({
      path: upstreamPath,
      elapsedMs: Date.now() - startedAt,
      errorClass: err instanceof Error ? err.name : typeof err,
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