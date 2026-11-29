import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import AllocCell from "./AllocCell.jsx";
import AllocationNote from "./AllocationNote.jsx";
import UpdatedCell from "./UpdatedCell.jsx";
import { AdviceBadge, Pct } from "./PortfolioTable.jsx";
import { MARKETS, tickerOf } from "../market.js";

export default function PicksTable({ onSelect, allocation, market = "IN" }) {
  const m = MARKETS[market];
  // Suggested sizing is one rupee basket (NSE watchlist + NSE picks).
  const sized = market === "IN";
  const current = useRef(market);
  current.current = market;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.picks(refresh, market);
      if (market !== current.current) return; // the user switched view meanwhile
      setData(result);
    } catch (e) {
      if (market === current.current) setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    load();
  }, [market]);

  return (
    <div className="section">
      <div className="section-head">
        <h2>🏆 Top 20 Picks (AI screener · {market === "US" ? "S&P 100" : "Nifty 100"})</h2>
        <button className="ghost" onClick={() => load(true)} disabled={loading}>
          {loading ? "Screening… (can take a few minutes)" : "↻ Refresh picks"}
        </button>
      </div>
      <div className="card">
        {error ? (
          <div className="loading">
            AI screener unavailable: {error}
          </div>
        ) : loading && !data ? (
          <div className="loading">Running AI screener…</div>
        ) : data ? (
          <>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Share</th>
                  <th>Price {m.currency}</th>
                  <th>1M</th>
                  <th>1Y</th>
                  <th>Advice</th>
                  {sized && <th title="Suggested share of this basket — sized by conviction and volatility, capped for concentration">Suggested</th>}
                  <th title="When this row's price was last fetched — hover a time for the trading day of the last close">Updated</th>
                  <th style={{ textAlign: "left" }}>Why</th>
                </tr>
              </thead>
              <tbody>
                {data.picks.map((p) => (
                  <tr key={p.symbol} onClick={() => onSelect?.(p)} title="Click for full data + reasoning">
                    <td>{p.rank}</td>
                    <td style={{ textAlign: "left" }}>
                      <span className="share-name">{p.name}</span>
                      <span className="share-symbol">{tickerOf(p.symbol)}</span>
                    </td>
                    <td>{p.price ? p.price.toLocaleString(m.locale) : "—"}</td>
                    <td><Pct value={p.ret_1m} /></td>
                    <td><Pct value={p.ret_1y} /></td>
                    <td><AdviceBadge advice={p.recommendation} /></td>
                    {sized && (
                      <AllocCell
                        pct={allocation?.per_symbol?.[p.symbol]?.suggested_pct}
                        why={allocation?.per_symbol?.[p.symbol]?.reason}
                        signal={allocation?.per_symbol?.[p.symbol]?.signal}
                      />
                    )}
                    <UpdatedCell ts={p.updated_at} fallback={data.generated_at} priceDate={p.price_date} />
                    <td style={{ textAlign: "left", whiteSpace: "normal", minWidth: 220 }}>
                      {p.rationale}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
              {sized && <AllocationNote allocation={allocation} scope="picks" />}
            <div style={{ padding: "10px 14px" }} className="muted">
              {data.market_note} · Generated {data.generated_at}
              {data.cached ? " (cached from an earlier day — refresh for today's picks)" : ""}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
