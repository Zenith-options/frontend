// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTradeTicket } from "./useTradeTicket";

const open = vi.fn();
vi.mock("../../../../lib/context/BackendDataContext", () => ({
  useBackendData: () => ({ account: { balance: 1_000_000 }, open }),
}));
vi.mock("../../../../lib/store/wallet", () => ({
  useWalletStore: (selector: (state: { token: string }) => unknown) => selector({ token: "token" }),
}));
vi.mock("../../../../lib/integrity/integrityStore", () => ({
  useIntegrityStore: (selector: (state: { isTradingBlocked: () => boolean }) => unknown) =>
    selector({ isTradingBlocked: () => false }),
}));

const trade = {
  side: "call" as const,
  mode: "buy" as const,
  row: { strike: 100, call: { premium: 2 }, put: { premium: 2 } },
};

describe("useTradeTicket quantity submission guard", () => {
  beforeEach(() => open.mockReset());

  it.each(["0", "-1", "1.5", ""]) ("does not submit invalid contracts (%s)", async (contracts) => {
    const { result } = renderHook(() => useTradeTicket({
      trade, sym: "BTC", expiry: { days: 30 } as never, spot: 100,
      contracts, setContracts: vi.fn(), onDone: vi.fn(),
    }));

    await act(async () => result.current.execTrade());

    expect(open).not.toHaveBeenCalled();
  });
});
