import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("GET /api/stats.json", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns upstream stats unchanged on success", async () => {
    const payload = { tvl: 123, vaults: 4 };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(payload)));

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(payload);
  });

  it("returns an error response when the upstream request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("backend unavailable")));

    const response = await GET();

    expect(response.status).toBe(502);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "upstream_unavailable" });
  });
});
