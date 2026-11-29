import { useCallback, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";
import PortfolioTable from "./components/PortfolioTable.jsx";
import PicksTable from "./components/PicksTable.jsx";
import SmallCapTable from "./components/SmallCapTable.jsx";
import StockDrawer from "./components/StockDrawer.jsx";
import AddShareDialog from "./components/AddShareDialog.jsx";
import Login from "./components/Login.jsx";
import ChatPanel from "./components/ChatPanel.jsx";
import MetricsDialog from "./components/MetricsDialog.jsx";
import { MARKETS } from "./market.js";

const MARKET_KEY = "adviser_market";

export default function App() {
  const [authed, setAuthed] = useState(() => Boolean(getToken()));
  const [shares, setShares] = useState(null);
  const [allocation, setAllocation] = useState(null);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [market, setMarket] = useState(() => (localStorage.getItem(MARKET_KEY) === "US" ? "US" : "IN"));

  useEffect(() => {
    document.title = `My Shares — ${MARKETS[market].title}`;
  }, [market]);

  const switchMarket = (next) => {
    if (next === market) return;
    localStorage.setItem(MARKET_KEY, next);
    setShares(null);       // show "loading", not the other market's rows
    setAllocation(null);
    setSelected(null);
    setMarket(next);
  };

  useEffect(() => {
    const onExpired = () => setAuthed(false);
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, []);

  const loadWatchlist = useCallback(async () => {
    try {
      const data = await api.watchlist(market);
      setShares(data.shares);
      // The suggested allocation is one rupee basket: NSE watchlist + NSE picks.
      if (market === "IN") api.allocation().then(setAllocation).catch(() => setAllocation(null));
      else setAllocation(null);

      setUpdatedAt(new Date());
      setError(null);
    } catch (e) {
      setError(`Could not load market data: ${e.message}`);
    }
  }, [market]);

  useEffect(() => {
    if (!authed) return;
    loadWatchlist();
    const id = setInterval(loadWatchlist, 60_000);
    return () => clearInterval(id);
  }, [loadWatchlist, authed]);

  const handleAdd = async (symbol, name) => {
    await api.addShare(symbol, name);
    setShowAdd(false);
    loadWatchlist();
  };

  const handleRemove = async (symbol) => {
    await api.removeShare(symbol);
    setSelected(null);
    loadWatchlist();
  };

  if (!authed) {
    return <Login onLogin={() => setAuthed(true)} />;
  }

  const logout = () => {
    setToken(null);
    setShares(null);
    setAuthed(false);
  };

  return (
    <div className="app">
      <div className="topbar">
        <h1>📈 My Shares — {MARKETS[market].title}</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="market-toggle" role="radiogroup" aria-label="Market">
            {Object.entries(MARKETS).map(([key, m]) => (
              <label key={key} className={market === key ? "active" : ""}>
                <input
                  type="radio"
                  name="market"
                  value={key}
                  checked={market === key}
                  onChange={() => switchMarket(key)}
                />
                {m.flag} {m.label}
              </label>
            ))}
          </div>
          {updatedAt && (
            <span className="meta">
              Last updated {updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button onClick={() => setShowAdd(true)}>＋ Add share</button>
          <button className="ghost" onClick={() => setShowMetrics(true)}>📊 Metrics</button>
          <button className="ghost" onClick={logout}>Log out</button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="section">
        <div className="section-head">
          <h2>My Portfolio</h2>
        </div>
        <div className="card">
          {shares === null ? (
            <div className="loading">Loading market data…</div>
          ) : (
            <PortfolioTable shares={shares} onSelect={setSelected} allocation={allocation} market={market} />
          )}
        </div>
      </div>

      <PicksTable allocation={market === "IN" ? allocation : null} market={market}
        onSelect={(p) =>
          setSelected({
            symbol: p.symbol,
            name: p.name,
            pick: { rank: p.rank, recommendation: p.recommendation, rationale: p.rationale },
          })
        }
      />
      {market === "IN" ? (
        <SmallCapTable onSelect={setSelected} />
      ) : (
        <p className="market-note">
          The small &amp; mid cap screen and the suggested sizing cover NSE shares only, so they
          are hidden in the US view. US prices are in US dollars.
        </p>
      )}

      <p className="disclaimer">
        ⚠ Market data via Yahoo Finance (~15 min delayed). Recommendations and predictions are
        AI/rule generated for information only — not financial advice.
      </p>

      {selected && (
        <StockDrawer
          share={selected}
          onClose={() => setSelected(null)}
          onRemove={handleRemove}
          onWatchlistChange={loadWatchlist}
        />
      )}
      {showAdd && <AddShareDialog market={market} onAdd={handleAdd} onClose={() => setShowAdd(false)} />}
      {showMetrics && <MetricsDialog onClose={() => setShowMetrics(false)} />}
      <ChatPanel />
    </div>
  );
}
