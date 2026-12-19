import { NextRequest } from "next/server";
import { middleware } from "./middleware";

describe("locale middleware", () => {
  it("redirects an unsupported locale-like prefix to the default locale and preserves the query", () => {
    const response = middleware(new NextRequest("https://example.test/en-US/options?tab=chain"));

    // Next middleware's redirect instruction is encoded in its internal header.
    expect(response.headers.get("x-middleware-rewrite") ?? response.headers.get("location")).toBe("https://example.test/en/options?tab=chain");
  });

  it.each(["/es/options", "/pt/options", "/options"])("keeps valid locale path %s on its existing route", (path) => {
    const response = middleware(new NextRequest(`https://example.test${path}`));

    expect(response.status).not.toBe(404);
  });
});
