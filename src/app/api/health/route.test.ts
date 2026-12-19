import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllGlobals());

describe("GET /api/health", () => {
  it("reports healthy when the backend responds successfully", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ status: "ok", backend_status: "ok" });
  });

  it("reports 503 with the failed dependency when the backend is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connection refused")));
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ status: "error", backend_status: "unreachable" });
  });

  it("does not expose the backend URL in failure responses", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://private-backend.example");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connection refused")));
    const response = await GET();
    expect(await response.text()).not.toContain("private-backend.example");
  });
});
