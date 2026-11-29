"""Which market a symbol belongs to, and what that changes.

The app was NSE-only, so "India" was implicit everywhere: the .NS suffix, the
rupee sign, crore units, the Nifty as the benchmark. A US view needs those to be
looked up rather than assumed. The market is derived from the symbol itself
(Yahoo's convention: NSE tickers end in .NS, US tickers carry no suffix), so no
database column or migration is needed and every existing row stays IN.
"""
from __future__ import annotations

import re
from typing import Dict

IN, US = "IN", "US"
MARKETS = (IN, US)

# Plain US tickers: 1-5 letters, optionally a share class (BRK-B, BF-B).
_US_TICKER = re.compile(r"^[A-Z]{1,5}(-[A-Z])?$")

# Yahoo exchange codes for US primary listings (Nasdaq tiers, NYSE, NYSE
# American, NYSE Arca, Cboe BZX). Used to keep search results to real US
# listings instead of the Frankfurt/Mexico duplicates Yahoo also returns.
US_EXCHANGES = {"NMS", "NGM", "NCM", "NYQ", "ASE", "PCX", "BTS"}

_INFO: Dict[str, Dict[str, str]] = {
    IN: {"currency": "₹", "code": "INR", "exchange": "NSE", "benchmark": "^NSEI",
         "benchmark_name": "Nifty 50"},
    US: {"currency": "$", "code": "USD", "exchange": "NYSE/Nasdaq", "benchmark": "^GSPC",
         "benchmark_name": "S&P 500"},
}


def market_of(symbol: str) -> str:
    return IN if symbol.upper().endswith(".NS") else US


def info(market: str) -> Dict[str, str]:
    return _INFO[market]


def is_valid_symbol(symbol: str, market: str) -> bool:
    symbol = symbol.upper()
    if market == IN:
        return symbol.endswith(".NS")
    return bool(_US_TICKER.match(symbol))


def ticker(symbol: str) -> str:
    """Display ticker without the exchange suffix."""
    return symbol.upper().replace(".NS", "")
