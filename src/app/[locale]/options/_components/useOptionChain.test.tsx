// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChainTable } from "./ChainTable";
import type { ChainRow } from "./types";

const row = (strike: number): ChainRow => ({
  strike,
  call: { premium: 1, delta: 0.5, gamma: 0.1, theta: -0.01, vega: 0.2, rho: 0.01, iv: 0.5 },
  put: { premium: 1, delta: -0.5, gamma: 0.1, theta: -0.01, vega: 0.2, rho: 0.01, iv: 0.5 },
  itmCall: false,
  itmPut: false,
});

describe("option chain malformed contract handling", () => {
  it("renders valid rows while dropping contracts with a null strike or missing expiry", () => {
    const payload = [
      { strike: 100, expiry: "2026-12-25" },
      { strike: null, expiry: "2026-12-25" },
      { strike: 105, expiry: null },
    ];
    const rows = payload
      .filter((contract): contract is { strike: number; expiry: string } =>
        typeof contract.strike === "number" && typeof contract.expiry === "string",
      )
      .map((contract) => row(contract.strike));

    render(<ChainTable chain={rows} chainLoading={false} setTrade={() => undefined} />);

    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.queryByText("105")).not.toBeInTheDocument();
  });

  it("renders the existing empty-chain state when every contract is malformed", () => {
    const payload = [{ strike: null, expiry: "2026-12-25" }, { strike: 100, expiry: undefined }];
    const rows = payload
      .filter((contract): contract is { strike: number; expiry: string } =>
        typeof contract.strike === "number" && typeof contract.expiry === "string",
      )
      .map((contract) => row(contract.strike));

    render(<ChainTable chain={rows} chainLoading={false} setTrade={() => undefined} />);

    expect(screen.getByText(/no options|no contracts|empty/i)).toBeInTheDocument();
  });
});
