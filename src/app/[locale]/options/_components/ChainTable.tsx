"use client";

import { memo, type KeyboardEvent } from "react";
import { seededRandom, fmtN, fmtK } from "../../../../lib/pricing";
import type { ChainRow, TradeState } from "./types";
import { chainRowLabel } from "./types";

interface Props{chain:ChainRow[];chainLoading:boolean;setTrade:(t:TradeState)=>void;market?:string;}

// Focus ring only appears on keyboard focus; idle styling is unchanged.
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--brand)]";

// Keyboard activation for the clickable cells (they are role="button" divs).
const onKey = (fn: () => void) => (e: KeyboardEvent<HTMLDivElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
};
void onKey;

// ─── Memoized row ─────────────────────────────────────────────────────────────
// Each strike row is memoized: only re-renders when its own `row` object
// identity changes (the chain hook uses mergeChain structural-sharing so
// unchanged strikes keep their object identity across repaints).
interface RowProps {
  row: ChainRow;
  isAtm: boolean;
  setTrade: (t: TradeState) => void;
}

const ChainRowMemo = memo(function ChainRowMemo({ row, isAtm, setTrade }: RowProps) {
  const sp = Math.max(0.00001, row.call.premium * 0.003);
  const vol = Math.round(seededRandom(row.strike * 1000) * 200 + 20);
  const oi = Math.round(seededRandom(row.strike * 1000 + 7) * 5000 + 100);
  const label = chainRowLabel(row);
  const activate = () => setTrade({ row, side: "call", mode: "buy" });
  return (
    <tr
      key={row.strike}
      role="row"
      tabIndex={0}
      aria-label={label}
      className={`chain-row${row.itmCall ? " itm-call" : ""}${row.itmPut ? " itm-put" : ""} ${FOCUS}`}
      style={{ background: isAtm ? "var(--atm-dim)" : undefined }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
    >
      <td className="cc" role="gridcell" aria-label={`${label}, volume ${vol}`}>{vol}</td>
      <td className="cc" role="gridcell" aria-label={`${label}, open interest ${oi}`}>{oi.toLocaleString()}</td>
      <td
        className={`cc tradeable call ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to write (sell)"
        aria-label={`${label}, call bid, write (sell)`}
        onClick={() => setTrade({ row, side: "call", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "write" }); } }}
      >
        {fmtN(Math.max(0, row.call.premium - sp))}
      </td>
      <td
        className={`cc tradeable call ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
        aria-label={`${label}, call ask, buy`}
        onClick={() => setTrade({ row, side: "call", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "buy" }); } }}
      >
        {fmtN(row.call.premium + sp)}
      </td>
      <td className="cc brand" role="gridcell" aria-label={`${label}, call implied volatility ${(row.call.iv * 100).toFixed(1)} percent`}>{(row.call.iv * 100).toFixed(1)}</td>
      <th scope="row" className={`strike-cell${isAtm ? " atm" : ""}`} aria-label={`${label}${isAtm ? ", at the money" : ""}`}>
        {fmtK(row.strike)}
        {isAtm && <div style={{ fontSize: 7, marginTop: 1, opacity: 0.6 }}>ATM</div>}
      </th>
      <td className="cc brand" role="gridcell" aria-label={`${label}, put implied volatility ${(row.put.iv * 100).toFixed(1)} percent`}>{(row.put.iv * 100).toFixed(1)}</td>
      <td
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
        aria-label={`${label}, put ask, buy`}
        onClick={() => setTrade({ row, side: "put", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "buy" }); } }}
      >
        {fmtN(row.put.premium + sp)}
      </td>
      <td
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to write (sell)"
        aria-label={`${label}, put bid, write (sell)`}
        onClick={() => setTrade({ row, side: "put", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "write" }); } }}
      >
        {fmtN(Math.max(0, row.put.premium - sp))}
      </td>
      <td className="cc" role="gridcell" aria-label={`${label}, open interest ${oi}`}>{oi.toLocaleString()}</td>
      <td className="cc" role="gridcell" aria-label={`${label}, volume ${vol}`}>{vol}</td>
    </tr>
  );
},
// Custom comparator: skip re-render when row identity and ATM flag are unchanged.
// setTrade is stable (useCallback in the parent) so comparing it is optional but safe.
(prev, next) => prev.row === next.row && prev.isAtm === next.isAtm && prev.setTrade === next.setTrade);

// ─── Table ─────────────────────────────────────────────────────────────────────
function ChainTableImpl({ chain, chainLoading, setTrade, market }: Props) {
  const atmIdx = chain.findIndex((r) => !r.itmCall);
  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {chainLoading && chain.length === 0 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            fontSize: 12,
            color: "var(--text-lo)",
          }}
        >
          Loading chain…
        </div>
      ) : (
        <table className="chain-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <caption className="sr-only">
            {market ? `Option chain for ${market}` : "Option chain"}
          </caption>
          <thead>
            {/* Headers */}
            <tr className="chain-header">
              {["Vol", "OI", "Bid", "Ask", "IV"].map((h) => (
                <th key={"c" + h} scope="col" className="ch call">
                  {h}
                </th>
              ))}
              <th scope="col" className="ch center">Strike</th>
              {["IV", "Ask", "Bid", "OI", "Vol"].map((h) => (
                <th key={"p" + h} scope="col" className="ch put">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chain.map((row, i) => (
              <ChainRowMemo
                key={row.strike}
                row={row}
                isAtm={i === atmIdx}
                setTrade={setTrade}
              />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export const ChainTable = memo(ChainTableImpl);
