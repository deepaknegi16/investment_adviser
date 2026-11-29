from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import market_data, markets, recommend
from ..db import WatchlistItem, get_db

router = APIRouter(prefix="/api")


class AddShare(BaseModel):
    symbol: str
    name: str


@router.get("/watchlist")
def get_watchlist(market: str = Query(markets.IN, pattern="^(IN|US)$"),
                  db: Session = Depends(get_db)):
    items = [i for i in db.query(WatchlistItem).order_by(WatchlistItem.added_at).all()
             if markets.market_of(i.symbol) == market]
    symbols = [i.symbol for i in items]
    if not symbols:
        return {"shares": []}
    closes_map = market_data.get_closes(symbols)
    consensus_map = market_data.get_consensus_bulk(symbols)
    shares = []
    for item in items:
        closes = closes_map.get(item.symbol)
        if closes is None or closes.empty:
            shares.append({"symbol": item.symbol, "name": item.name, "error": "no data"})
            continue
        m = market_data.compute_metrics(closes)
        consensus = consensus_map.get(item.symbol) or {}
        rec = recommend.recommendation(
            m, consensus.get("mean"), markets.info(markets.market_of(item.symbol))["currency"])
        shares.append({
            "symbol": item.symbol,
            "name": item.name,
            **m,
            "status": recommend.status_color(m),
            "advice": rec["advice"],
            "advice_logic": rec["logic"],
            "consensus": consensus,
            "sector": None,  # filled below, only for names that made the cut
        })

    # Sector for the table, and a background warm so /api/allocation has the
    # fundamentals it needs. Sizing itself lives in ONE place — portfolio.py —
    # because the watchlist and the screener are not two separate portfolios.
    for sh in shares:
        if not sh.get("error"):
            sh["sector"] = market_data.cached_sector(sh["symbol"])
    market_data.warm_fundamentals([s["symbol"] for s in shares if not s.get("error")])

    return {"shares": shares}


@router.post("/watchlist", status_code=201)
def add_share(body: AddShare, db: Session = Depends(get_db)):
    symbol = body.symbol.strip().upper()
    market = markets.market_of(symbol)
    if not markets.is_valid_symbol(symbol, market):
        raise HTTPException(
            400, "Use an NSE symbol ending in .NS, or a plain US ticker such as NVDA.")
    if db.get(WatchlistItem, symbol):
        raise HTTPException(409, f"{symbol} is already in the watchlist.")
    closes = market_data.get_closes([symbol]).get(symbol)
    if closes is None or closes.empty:
        raise HTTPException(400, f"No price data found for {symbol}.")
    db.add(WatchlistItem(symbol=symbol, name=body.name.strip() or symbol))
    db.commit()
    return {"symbol": symbol, "name": body.name}


@router.delete("/watchlist/{symbol}")
def remove_share(symbol: str, db: Session = Depends(get_db)):
    item = db.get(WatchlistItem, symbol.upper())
    if not item:
        raise HTTPException(404, "Not in watchlist.")
    db.delete(item)
    db.commit()
    return {"removed": symbol.upper()}


@router.get("/search")
def search(q: str, market: str = Query(markets.IN, pattern="^(IN|US)$")):
    if len(q.strip()) < 2:
        return {"results": []}
    return {"results": market_data.search_symbols(q.strip(), market)}
