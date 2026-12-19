"use client";

import { memo, type KeyboardEvent } from "react";
import { seededRandom, fmtN, fmtK } from "../../../../lib/pricing";
import type { ChainRow, TradeState } from "./types";
import { chainRowLabel } from "./types";

interface Props{chain:ChainRow[];chainLoading:boolean;setTrade:(t:TradeState)=>void;}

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
    <div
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
      <div className="cc" role="gridcell" aria-label={`${label}, volume ${vol}`}>{vol}</div>
      <div className="cc" role="gridcell" aria-label={`${label}, open interest ${oi}`}>{oi.toLocaleString()}</div>
      <div
        className={`cc tradeable call ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to write (sell)"
        aria-label={`${label}, call bid, write (sell)`}
        onClick={() => setTrade({ row, side: "call", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "write" }); } }}
      >
        {fmtN(Math.max(0, row.call.premium - sp))}
      </div>
      <div
        className={`cc tradeable call ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
        aria-label={`${label}, call ask, buy`}
        onClick={() => setTrade({ row, side: "call", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "buy" }); } }}
      >
        {fmtN(row.call.premium + sp)}
      </div>
      <div className="cc brand" role="gridcell" aria-label={`${label}, call implied volatility ${(row.call.iv * 100).toFixed(1)} percent`}>{(row.call.iv * 100).toFixed(1)}</div>
      <div className={`strike-cell${isAtm ? " atm" : ""}`} role="gridcell" aria-label={`${label}${isAtm ? ", at the money" : ""}`}>
        {fmtK(row.strike)}
        {isAtm && <div style={{ fontSize: 7, marginTop: 1, opacity: 0.6 }}>ATM</div>}
      </div>
      <div className="cc brand" role="gridcell" aria-label={`${label}, put implied volatility ${(row.put.iv * 100).toFixed(1)} percent`}>{(row.put.iv * 100).toFixed(1)}</div>
      <div
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
        aria-label={`${label}, put ask, buy`}
        onClick={() => setTrade({ row, side: "put", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "buy" }); } }}
      >
        {fmtN(row.put.premium + sp)}
      </div>
      <div
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to write (sell)"
        aria-label={`${label}, put bid, write (sell)`}
        onClick={() => setTrade({ row, side: "put", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "write" }); } }}
      >
        {fmtN(Math.max(0, row.put.premium - sp))}
      </div>
      <div className="cc" role="gridcell" aria-label={`${label}, open interest ${oi}`}>{oi.toLocaleString()}</div>
      <div className="cc" role="gridcell" aria-label={`${label}, volume ${vol}`}>{vol}</div>
    </div>
  );
},
// Custom comparator: skip re-render when row identity and ATM flag are unchanged.
// setTrade is stable (useCallback in the parent) so comparing it is optional but safe.
(prev, next) => prev.row === next.row && prev.isAtm === next.isAtm && prev.setTrade === next.setTrade);

// ─── Table ─────────────────────────────────────────────────────────────────────
function ChainTableImpl({ chain, chainLoading, setTrade }: Props) {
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
        <div role="grid" aria-label="Option chain">
          {/* Headers */}
          <div className="chain-header" role="row">
            {["Vol", "OI", "Bid", "Ask", "IV"].map((h) => (
              <div key={"c" + h} className="ch call" role="columnheader">
                {h}
              </div>
            ))}
            <div className="ch center" role="columnheader">Strike</div>
            {["IV", "Ask", "Bid", "OI", "Vol"].map((h) => (
              <div key={"p" + h} className="ch put" role="columnheader">
                {h}
              </div>
            ))}
          </div>

          {chain.map((row, i) => (
            <ChainRowMemo
              key={row.strike}
              row={row}
              isAtm={i === atmIdx}
              setTrade={setTrade}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export const ChainTable = memo(ChainTableImpl);
