import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/og", () => ({ ImageResponse: class ImageResponse {} }));
vi.mock("../../../../lib/share/payload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../lib/share/payload")>();
  return { ...actual, getSigningSecret: () => "test-secret", verifyShareId: vi.fn() };
});

import { verifyShareId } from "../../../../lib/share/payload";
import { GET } from "./route";

describe("GET /api/og/trade error logging (#542)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }));
    vi.mocked(verifyShareId).mockReset();
  });

  it("logs only the stable error code and public trade id when rendering fails", async () => {
    const failure = new Error("failed for https://example.test/api/og/trade?id=secret-query-value");
    vi.mocked(verifyShareId).mockRejectedValue(failure);
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await GET(new Request("https://example.test/api/og/trade?id=public-trade-id&token=private"));
      expect(errorLog).toHaveBeenCalledWith({ code: "OG_TRADE_RENDER_FAILED", tradeId: "public-trade-id" });
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain("private");
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain("secret-query-value");
    } finally {
      errorLog.mockRestore();
    }
  });
});
