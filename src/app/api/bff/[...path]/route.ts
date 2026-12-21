import { NextRequest, NextResponse } from "next/server";
import { getOrCreateRequestId, REQUEST_ID_HEADER } from "@/lib/request-id";

const BACKEND_URL = process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const requestId = getOrCreateRequestId(request.headers);
  const targetPath = `/${path.join("/")}`;
  const search = request.nextUrl.search;
  const targetUrl = `${BACKEND_URL}${targetPath}${search}`;

  const upstreamHeaders = new Headers(request.headers);
  upstreamHeaders.set(REQUEST_ID_HEADER, requestId);
  upstreamHeaders.delete("host");

  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";

  try {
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
