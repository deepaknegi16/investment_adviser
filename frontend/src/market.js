// Market is derived from the symbol, the same rule the backend uses
// (app/markets.py): NSE tickers end in .NS, US tickers carry no suffix.
export const MARKETS = {
  IN: { label: "India", flag: "🇮🇳", title: "Indian Market", currency: "₹", locale: "en-IN", exchange: "NSE" },
  US: { label: "US", flag: "🇺🇸", title: "US Market", currency: "$", locale: "en-US", exchange: "NYSE / Nasdaq" },
};

export const marketOf = (symbol = "") => (symbol.toUpperCase().endsWith(".NS") ? "IN" : "US");

export const tickerOf = (symbol = "") => symbol.replace(".NS", "");

/** Price with its currency sign and the market's digit grouping. */
export function money(symbol, value) {
  if (value === null || value === undefined) return "—";
  const m = MARKETS[marketOf(symbol)];
  return `${m.currency}${Number(value).toLocaleString(m.locale)}`;
}
