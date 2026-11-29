from __future__ import annotations

import datetime as dt
import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import markets, rag, smallcap
from ..agents.runner import AgentUnavailable
from ..agents.screener import screen_top_picks
from ..db import AiPicks, AiPicksUS, SmallCapScreen, get_db

router = APIRouter(prefix="/api")


@router.get("/picks")
def picks(
    refresh: bool = False,
    market: str = Query(markets.IN, pattern="^(IN|US)$"),
    db: Session = Depends(get_db),
):
    Model = AiPicksUS if market == markets.US else AiPicks
    today = dt.date.today().isoformat()
    if not refresh:
        cached = db.query(Model).order_by(Model.date.desc()).first()
        if cached:
            payload = json.loads(cached.payload_json)
            payload["cached"] = cached.date != today
            return payload

    try:
        result = screen_top_picks(market)
    except AgentUnavailable as e:
        raise HTTPException(503, str(e))
    except RuntimeError as e:
        raise HTTPException(502, str(e))

    row = db.get(Model, today)
    if row:
        row.payload_json = json.dumps(result)
    else:
        db.add(Model(date=today, payload_json=json.dumps(result)))
    db.commit()
    try:
        rag.index_picks(result)  # feed the chat's RAG index
    except Exception:
        pass  # indexing must never break the picks response
    result["cached"] = False
    return result


@router.get("/smallcaps")
def smallcaps(refresh: bool = False, db: Session = Depends(get_db)):
    """Small/mid caps that clear a hard fundamental and liquidity base.

    Separate from /picks on purpose: that screens the Nifty 100 on momentum,
    where the smallest name is ~Rs 3 lakh crore. This one starts from a quality
    and tradability floor and only ranks what survives it.
    """
    today = dt.date.today().isoformat()
    if not refresh:
        row = db.query(SmallCapScreen).order_by(SmallCapScreen.date.desc()).first()
        if row:
            payload = json.loads(row.payload_json)
            payload["cached"] = row.date != today
            payload["as_of"] = row.date
            return payload

    result = smallcap.screen()
    if smallcap.is_degraded(result):
        # Never save an outage over a real screen. Serve the last good one and
        # say why, so the user is not left with an empty table until tomorrow.
        note = (
            f"Rescreen failed: Yahoo returned data for only {result['n_assessed']} "
            f"of {result['n_universe']} names, usually because it is throttling "
            f"requests. Try again in a few minutes."
        )
        last = (
            db.query(SmallCapScreen)
            .order_by(SmallCapScreen.date.desc())
            .first()
        )
        if last:
            payload = json.loads(last.payload_json)
            payload["cached"] = True
            payload["as_of"] = last.date
            payload["refresh_failed"] = note + f" Showing the screen from {last.date}."
            return payload
        result["cached"] = False
        result["as_of"] = today
        result["refresh_failed"] = note
        return result   # nothing better to show, but do not persist it

    row = db.get(SmallCapScreen, today)
    if row:
        row.payload_json = json.dumps(result)
    else:
        db.add(SmallCapScreen(date=today, payload_json=json.dumps(result)))
    db.commit()
    result["cached"] = False
    result["as_of"] = today
    return result
