import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/vaults", () => ({ getVaults: vi.fn() }));

import { getVaults } from "@/lib/api/vaults";
import { GET } from "./route";

describe("GET /api/public/vaults upstream failure (#541)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_VAULTS", "true");
    vi.mocked(getVaults).mockReset();
  });

  it("returns an uncached 502 with Retry-After when the backend is unavailable", async () => {
    vi.mocked(getVaults).mockRejectedValue(new Error("connection refused"));

    const response = await GET(new Request("http://localhost/api/public/vaults") as never);

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "upstream unavailable" });
    expect(response.headers.get("Retry-After")).toBe("5");
    expect(response.headers.get("Cache-Control")).toBeNull();
  });
});
