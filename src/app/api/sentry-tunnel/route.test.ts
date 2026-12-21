import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => vi.unstubAllGlobals());

describe("POST /api/sentry-tunnel", () => {
  const envelope = '{"dsn":"https://public@sentry.io/123"}\n{"type":"event"}\n{}';
  const request = (body = envelope) => new Request("http://localhost/api/sentry-tunnel", {
    method: "POST",
    headers: { "content-type": "application/x-sentry-envelope" },
    body,
  });

  it("returns 502 when forwarding rejects without exposing the envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connection failed")));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain(envelope);
    expect(errorLog).not.toHaveBeenCalledWith(expect.stringContaining(envelope));
  });

  it("returns 502 when Sentry responds with a failure status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect((await POST(request())).status).toBe(502);
  });

  it("rejects malformed envelopes with 400", async () => {
    expect((await POST(request("not-json\n{}"))).status).toBe(400);
  });
});
