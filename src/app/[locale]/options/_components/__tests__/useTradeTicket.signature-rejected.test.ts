// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../../../lib/api/client";
import { useTradeTicket } from "../useTradeTicket";

const openBackendPosition = vi.fn();
vi.mock("../../../../../lib/context/BackendDataContext", () => ({
  useBackendData: () => ({ account: { balance: 100_000 }, open: openBackendPosition }),
}));
vi.mock("../../../../../lib/store/wallet", () => ({
  useWalletStore: (selector: (state: { token: string }) => unknown) => selector({ token: "wallet-token" }),
}));
vi.mock("../../../../../lib/integrity/integrityStore", () => ({
  useIntegrityStore: (selector: (state: { isTradingBlocked: () => boolean }) => unknown) =>
    selector({ isTradingBlocked: () => false }),
}));

const trade = {
  side: "call" as const,
  mode: "buy" as const,
  row: { strike: 100, call: { premium: 2 }, put: { premium: 2 } },
};

beforeEach(() => openBackendPosition.mockReset());

describe("useTradeTicket wallet signature rejection", () => {
  it("exposes a distinct informational rejection state without treating it as a trade error", async () => {
    openBackendPosition.mockRejectedValue(new ApiError(400, "User declined signature", { code: "USER_REJECTED" }));
    const { result } = renderHook(() => useTradeTicket({
      trade, sym: "ETH", expiry: { days: 30 } as never, spot: 100, contracts: "1",
      setContracts: vi.fn(), onDone: vi.fn(),
    }));
    await act(async () => result.current.execTrade());
    expect(result.current).toMatchObject({ signatureRejected: true, tradeError: null, submitting: false });
  });
});
