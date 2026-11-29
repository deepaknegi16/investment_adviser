/**
 * "Updated" column: when this row's price was last pulled from Yahoo.
 *
 * `ts` is the per-row fetch time (UTC ISO). Rows saved before the backend
 * started stamping it fall back to the table-level time (`fallback`), which may
 * be a full timestamp or a bare YYYY-MM-DD date. The tooltip also gives the
 * trading day of the last close, since on a weekend or after hours a fresh
 * fetch still shows the previous session's price.
 */
const sameDay = (a, b) => a.toDateString() === b.toDateString();

function format(value) {
  if (!value) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(dateOnly ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  if (dateOnly) return { short: day, full: d.toLocaleDateString("en-IN", { dateStyle: "medium" }) };
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
  return {
    short: sameDay(d, new Date()) ? time : `${day}, ${time}`,
    full: d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
  };
}

export default function UpdatedCell({ ts, fallback, priceDate }) {
  const f = format(ts) || format(fallback);
  if (!f) return <td className="muted">—</td>;
  const close = priceDate
    ? ` · last close ${new Date(`${priceDate}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}`
    : "";
  return (
    <td className="updated" title={`Price fetched ${f.full}${close}`}>
      {f.short}
    </td>
  );
}
