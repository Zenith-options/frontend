"use client";

import { memo, type KeyboardEvent } from "react";
import { seededRandom, fmtN, fmtK } from "../../../../lib/pricing";
import type { ChainRow, TradeState } from "./types";
import { chainRowLabel } from "./types";

interface Props{chain:ChainRow[];chainLoading:boolean;setTrade:(t:TradeState)=>void;market?:string;}

// Focus ring only appears on keyboard focus; idle styling is unchanged.
// Uses a solid 2px outline (not a box-shadow ring) so the indicator stays
// visible against the dark surfaces and meets WCAG 2.2 focus-appearance.
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--brand)]";

// Keyboard activation for the clickable cells (they are role="button" divs).
const onKey = (fn: () => void) => (e: KeyboardEvent<HTMLDivElement>) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
};
void onKey;

// ─── Memoized row ─────────────────────────────────────────────────────────────
// Each strike row is memoized and receives only its own primitive quote fields
// (strike, bid/ask premiums, IVs, ITM flags) plus the ATM flag. The custom
// comparator ignores the parent chain reference, so spot ticks that leave a
// strike's quote unchanged skip reconciliation entirely.
interface RowProps {
  strike: number;
  callPremium: number;
  callIv: number;
  putPremium: number;
  putIv: number;
  itmCall: boolean;
  itmPut: boolean;
  isAtm: boolean;
  setTrade: (t: TradeState) => void;
}

const ChainRowMemo = memo(function ChainRowMemo({
  strike,
  callPremium,
  callIv,
  putPremium,
  putIv,
  itmCall,
  itmPut,
  isAtm,
  setTrade,
}: RowProps) {
  const sp = Math.max(0.00001, callPremium * 0.003);
  const vol = Math.round(seededRandom(strike * 1000) * 200 + 20);
  const oi = Math.round(seededRandom(strike * 1000 + 7) * 5000 + 100);
  const label = chainRowLabel({ strike, call: { premium: callPremium, iv: callIv }, put: { premium: putPremium, iv: putIv }, itmCall, itmPut });
  // Rebuild the row payload only when a trade is actually clicked.
  const makeRow = (): ChainRow => ({
    strike,
    call: { premium: callPremium, iv: callIv },
    put: { premium: putPremium, iv: putIv },
    itmCall,
    itmPut,
  });
  const activate = () => setTrade({ row: makeRow(), side: "call", mode: "buy" });
  return (
<tr
      key={strike}
      role="row"
      tabIndex={0}
      aria-label={label}
      className={`chain-row${itmCall ? " itm-call" : ""}${itmPut ? " itm-put" : ""} ${FOCUS}`}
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
aria-label={`${label}, call bid, write (sell) — Write call at strike ${fmtK(row.strike)}`}
        onClick={() => setTrade({ row, side: "call", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "write" }); } }}
      >
{fmtN(Math.max(0, callPremium - sp))}
      </td>
      <td
        className={`cc tradeable call ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
aria-label={`${label}, call ask, buy — Buy call at strike ${fmtK(row.strike)}`}
        onClick={() => setTrade({ row, side: "call", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "call", mode: "buy" }); } }}
      >
{fmtN(callPremium + sp)}
      </td>
      <td className="cc brand" role="gridcell" aria-label={`${label}, call implied volatility ${(callIv * 100).toFixed(1)} percent`}>{(callIv * 100).toFixed(1)}</td>
      <th scope="row" className={`strike-cell${isAtm ? " atm" : ""}`} aria-label={`${label}${isAtm ? ", at the money" : ""}`}>
        {fmtK(strike)}
        {isAtm && <div style={{ fontSize: 7, marginTop: 1, opacity: 0.6 }}>ATM</div>}
      </th>
<td className="cc brand" role="gridcell" aria-label={`${label}, put implied volatility ${(putIv * 100).toFixed(1)} percent`}>{(putIv * 100).toFixed(1)}</td>
      <td
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to buy"
aria-label={`${label}, put ask, buy — Buy put at strike ${fmtK(row.strike)}`}
        onClick={() => setTrade({ row, side: "put", mode: "buy" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "buy" }); } }}
      >
{fmtN(putPremium + sp)}
      </td>
      <td
        className={`cc tradeable put ${FOCUS}`}
        role="button"
        tabIndex={0}
        title="Click to write (sell)"
aria-label={`${label}, put bid, write (sell) — Write put at strike ${fmtK(row.strike)}`}
        onClick={() => setTrade({ row, side: "put", mode: "write" })}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTrade({ row, side: "put", mode: "write" }); } }}
      >
{fmtN(Math.max(0, putPremium - sp))}
      </td>
      <td className="cc" role="gridcell" aria-label={`${label}, open interest ${oi}`}>{oi.toLocaleString()}</td>
      <td className="cc" role="gridcell" aria-label={`${label}, volume ${vol}`}>{vol}</td>
    </tr>
  );
},
// Custom comparator: compare only the fields the row renders (strike, bid/ask
// premiums, IVs, ITM flags) plus the ATM flag and the stable setTrade callback.
// The parent chain object reference is never compared.
(prev, next) =>
  prev.strike === next.strike &&
  prev.callPremium === next.callPremium &&
  prev.callIv === next.callIv &&
  prev.putPremium === next.putPremium &&
  prev.putIv === next.putIv &&
  prev.itmCall === next.itmCall &&
  prev.itmPut === next.itmPut &&
  prev.isAtm === next.isAtm &&
  prev.setTrade === next.setTrade);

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
              <ChainRow
                key={row.strike}
                strike={row.strike}
                callPremium={row.call.premium}
                callIv={row.call.iv}
                putPremium={row.put.premium}
                putIv={row.put.iv}
                itmCall={row.itmCall}
                itmPut={row.itmPut}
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
