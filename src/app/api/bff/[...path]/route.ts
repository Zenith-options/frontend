// Backend-for-frontend proxy (#118). Every authed backend call from the
// browser comes through here. The bearer token is attached server-side from
// the encrypted httpOnly session cookie. Only allowlisted paths and methods
// are proxied (src/lib/bff/allowlist.ts), and request and response bodies
// are streamed through.
import { NextRequest, NextResponse } from "next/server";
import { getOrCreateRequestId, REQUEST_ID_HEADER } from "@/lib/request-id";
import { proxy } from "../../../../lib/bff/handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> | { path: string[] } };

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD"]);

const BACKEND_URL = process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";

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

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const requestId = getOrCreateRequestId(request.headers);
  const targetPath = `/${path.join("/")}`;
  const search = request.nextUrl.search;
  const targetUrl = `${BACKEND_URL}${targetPath}${search}`;

  const upstreamHeaders = new Headers(request.headers);
  upstreamHeaders.set(REQUEST_ID_HEADER, requestId);
  upstreamHeaders.delete("host");

async function handle(req: Request, { params }: Ctx): Promise<Response> {
  const { path } = await params;
  const segments = path ?? [];
  const method = req.method.toUpperCase();
  const allowRetry = IDEMPOTENT_METHODS.has(method);
  // Upstream URL path without the query string.
  const upstreamPath = `/${segments.join("/")}`;
  const startedAt = Date.now();
  const hasBody = method !== "GET" && method !== "HEAD";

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
    const upstreamResponse = await fetch(targetUrl, {
      method,
      headers: upstreamHeaders,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });

    console.info(
      JSON.stringify({
        event: "bff_proxy",
        method,
        path: targetPath,
        status: upstreamResponse.status,
        requestId,
      }),
    );

    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set(REQUEST_ID_HEADER, requestId);

    return new NextResponse(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "bff_proxy_error",
        method,
        path: targetPath,
        status: 502,
        requestId,
        error: error instanceof Error ? error.message : String(error),
      }),
    );

    return NextResponse.json(
      { error: "Upstream request failed" },
      { status: 502, headers: { [REQUEST_ID_HEADER]: requestId } },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;
