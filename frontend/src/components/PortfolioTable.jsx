export function Pct({ value }) {
  if (value === null || value === undefined) return <span className="muted">—</span>;
  const cls = value > 0 ? "pos" : value < 0 ? "neg" : "muted";
  return <span className={cls}>{value > 0 ? "+" : ""}{value.toFixed(1)}%</span>;
}

import AllocCell from "./AllocCell.jsx";
import AllocationNote from "./AllocationNote.jsx";
import UpdatedCell from "./UpdatedCell.jsx";
import { MARKETS } from "../market.js";

export function AdviceBadge({ advice }) {
  if (!advice) return <span className="muted">—</span>;
  const cls = advice.includes("BUY") ? "buy" : advice === "SELL" ? "sell" : "hold";
  return <span className={`badge ${cls}`}>{advice}</span>;
}

export function Ownership({ ownership }) {
  const p = ownership?.promoters_pct;
  const i = ownership?.institutions_pct;
  const label = ownership?.insider_label || "Prom";
  if (p == null && i == null) return <span className="muted">—</span>;
  return (
    <span className="ownership" title={`${label === "Prom" ? "Promoter" : "Insider"} and institutional holding — click the row for named big holders`}>
      {p != null && <span>{label} <b>{p}%</b></span>}
      {p != null && i != null && <span className="muted"> · </span>}
      {i != null && <span>Inst <b>{i}%</b></span>}
    </span>
  );
}

export default function PortfolioTable({ shares, onSelect, allocation, market = "IN" }) {
  const m = MARKETS[market];
  const sized = market === "IN";   // suggested sizing covers the NSE basket only
  if (shares.length === 0) {
    return <div className="loading">Watchlist is empty — add a share to get started.</div>;
  }
  return (
    <>
    <table>
      <thead>
        <tr>
          <th>Share</th>
          <th>Price {m.currency}</th>
          <th>1W</th>
          <th>1M</th>
          <th>1Y</th>
          <th>5Y</th>
          <th style={{ textAlign: "center" }}>Status</th>
          <th>Big holders</th>
          <th>Advice</th>
          {sized && <th title="Suggested share of this basket — sized by conviction and volatility, capped for concentration">Suggested</th>}
          <th title="When this row's price was last fetched — hover a time for the trading day of the last close">Updated</th>
        </tr>
      </thead>
      <tbody>
        {shares.map((s) => (
          <tr key={s.symbol} onClick={() => !s.error && onSelect(s)}>
            <td>
              <span className="share-name">{s.name}</span>
              <span className="share-symbol">{s.symbol.replace(".NS", "")}</span>
            </td>
            {s.error ? (
              <td colSpan={sized ? 10 : 9} className="muted">no data available</td>
            ) : (
              <>
                <td>{s.price?.toLocaleString(m.locale)}</td>
                <td><Pct value={s.ret_1w} /></td>
                <td><Pct value={s.ret_1m} /></td>
                <td><Pct value={s.ret_1y} /></td>
                <td><Pct value={s.ret_5y} /></td>
                <td style={{ textAlign: "center" }}>
                  <span className={`dot ${s.status}`} title={s.status} />
                </td>
                <td><Ownership ownership={s.consensus?.ownership} /></td>
                <td><AdviceBadge advice={s.advice} /></td>
                {sized && (
                  <AllocCell
                    pct={allocation?.per_symbol?.[s.symbol]?.suggested_pct}
                    why={allocation?.per_symbol?.[s.symbol]?.reason}
                    signal={allocation?.per_symbol?.[s.symbol]?.signal}
                  />
                )}
                <UpdatedCell ts={s.updated_at} priceDate={s.price_date} />
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
    {sized && <AllocationNote allocation={allocation} />}
    </>
  );
}
