import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const fetchPreview = vi.fn();
vi.mock("../../../../lib/context/BackendDataContext", () => ({
  useBackendData: () => ({ account: { balance: 1000 }, openStrategy: vi.fn(), fetchStrategyPreview: fetchPreview }),
}));
vi.mock("../../../../lib/store/wallet", () => ({ useWalletStore: (selector: (state: { session: null }) => unknown) => selector({ session: null }) }));

import { useStrategyPreview } from "./useStrategyPreview";

describe("useStrategyPreview failed refetch (#539)", () => {
  it("clears the previous preview and exposes an error after a market refetch fails", async () => {
    fetchPreview.mockReset()
      .mockResolvedValueOnce({ price: 12, delta: 0.25 })
      .mockRejectedValueOnce(new Error("market unavailable"));

    const args = { sym: "ETH", expiryDays: 30, spot: 2000, marketVol: 0.6, qty: 1, onExecuted: vi.fn() };
    const { result, rerender } = renderHook(({ spot }) => useStrategyPreview({ ...args, spot }), {
      initialProps: { spot: 2000 },
    });

    await waitFor(() => expect(result.current.preview).toEqual({ price: 12, delta: 0.25 }));
    rerender({ spot: 2100 });
    await act(async () => { await Promise.resolve(); });

    expect(result.current.preview).toBeNull();
    expect(result.current.error).toMatch(/market unavailable/);
  });
});
