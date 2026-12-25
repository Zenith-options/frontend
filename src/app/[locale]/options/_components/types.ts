export interface Quote {
  bid: number | null;
  ask: number | null;
  premium: number;
  iv: number;
}

export interface ChainRow {
  strike: number;
  call: Quote;
  put: Quote;
  itmCall: boolean;
  itmPut: boolean;
}

export interface TradeState {
  row: ChainRow;
  side: "call" | "put";
  mode: "buy" | "write";
}

export type Market = (typeof MARKETS)[number];
export type Expiry = (typeof EXPIRIES)[number];
export type ViewTab = "chain" | "positions" | "strategies" | "surface";

/**
 * Builds a human-readable, screen-reader-friendly label for a chain row.
 * Includes the strike, expiry and side (call/put), plus the trade mode when provided.
 */
export function getChainRowLabel(
  row: ChainRow,
  expiry: Expiry,
  side: "call" | "put",
  mode?: "buy" | "write",
): string {
  const strike = row.strike.toFixed(2);
  const parts = [`Strike ${strike}`, `expiry ${expiry}`, side];
  if (mode) parts.push(mode);
  return parts.join(", ");
}
