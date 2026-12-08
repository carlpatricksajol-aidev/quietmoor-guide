"use client";

// The dashboard's few shared pieces: a figure tile, a change mark, a chart over days
// (bars or a line, drawn by hand so the page needs no chart library) and a ranked list
// with thin bars. One axis per chart, one accent, the value named on hover.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { dayLong, dayShort, fmt, type Fmt } from "@/lib/ceo/format";

// ---- A change against the period before ----

export function Delta({ v, upIsGood = true, vs }: { v: number | null; upIsGood?: boolean; vs: string }) {
  if (v === null) return <span className="cx-delta">No earlier period</span>;
  const flat = Math.abs(v) < 0.005;
  const up = v > 0;
  const tone = flat ? "flat" : up === upIsGood ? "good" : "bad";
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="cx-delta" data-tone={tone}>
      <Icon size={15} strokeWidth={2} aria-hidden="true" />
      <b>
        {flat ? "No change" : `${up ? "Up" : "Down"} ${(Math.abs(v) * 100).toFixed(Math.abs(v) < 0.1 ? 1 : 0)}%`}
      </b>{" "}
      {vs}
    </span>
  );
}

export function Tile({
  label,
  value,
  children,
  live = false,
}: {
  label: string;
  value: string;
  children?: ReactNode;
  live?: boolean;
}) {
  return (
    <div className="cx-tile">
      <p className="cx-tile__label">
        {label}
        {live ? <span className="cx-live">Live</span> : null}
      </p>
      <p className="cx-tile__n">{value}</p>
      {children ? <p className="cx-tile__foot">{children}</p> : null}
    </div>
  );
}

export function Card({
  title,
  note,
  children,
  className = "",
  aside,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
  aside?: ReactNode;
}) {
  return (
    <section className={`cx-card ${className}`}>
      <header className="cx-card__head">
        <div>
          <h2>{title}</h2>
          {note ? <p>{note}</p> : null}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

// ---- A ranked list with thin bars ----

export type Row = { name: string; value: number; show: string; sub?: string; kept?: boolean };

export function Rows({ rows, max }: { rows: Row[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  return (
    <ul className="cx-rows">
      {rows.map((r) => (
        <li key={r.name} data-kept={r.kept || undefined}>
          <span className="cx-rows__name">
            {r.name}
            {r.sub ? <small>{r.sub}</small> : null}
          </span>
          <span className="cx-rows__n">{r.show}</span>
          <span className="cx-rows__track" aria-hidden="true">
            <i style={{ width: `${Math.max(1.5, (Math.abs(r.value) / top) * 100)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---- A chart over days ----

export type Point = { date: string; v: number; v2?: number };

function niceStep(span: number, target: number): number {
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  return (unit < 1.5 ? 1 : unit < 3 ? 2 : unit < 7 ? 5 : 10) * pow;
}

export function TimeChart({
  points,
  kind,
  format,
  names,
  height = 280,
  fromZero = kind === "bars",
  label,
}: {
  points: Point[];
  kind: "bars" | "line";
  format: Fmt;
  names: [string] | [string, string]; // what v is, and v2 when there is one
  height?: number;
  fromZero?: boolean;
  label: string; // what the chart shows, for a screen reader
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const two = points.some((p) => p.v2 !== undefined);
  const pad = { top: 14, right: 4, bottom: 28, left: 52 }; // the left is the gutter for the scale
  const w = Math.max(0, width - pad.left - pad.right);
  const h = height - pad.top - pad.bottom;

  const scale = useMemo(() => {
    const all = points.flatMap((p) => (p.v2 === undefined ? [p.v] : [p.v, p.v2]));
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    if (fromZero) {
      lo = Math.min(0, lo);
      hi = Math.max(0, hi);
    }
    if (hi === lo) hi = lo + 1;
    const step = niceStep(hi - lo, 4);
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    const ticks: number[] = [];
    for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Number(t.toPrecision(12)));
    return { lo, hi, ticks };
  }, [points, fromZero]);

  const n = points.length;
  const band = n ? w / n : 0;
  const x = (i: number) => pad.left + band * (i + 0.5);
  const y = (v: number) => pad.top + h - ((v - scale.lo) / (scale.hi - scale.lo)) * h;
  const path = (get: (p: Point) => number) => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(get(p)).toFixed(1)}`).join("");
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 110))));
  const hover = at === null ? null : points[at];
  const barW = Math.max(2, band - (band > 8 ? 3 : 1));
  const tickFmt: Fmt = format === "usd" ? "usdShort" : format;

  return (
    <figure className="cx-chart">
      {two ? (
        <figcaption className="cx-legend">
          <span data-s="1">{names[0]}</span>
          <span data-s="2">{names[1]}</span>
        </figcaption>
      ) : null}
      <div
        ref={box}
        className="cx-chart__box"
        style={{ height }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left - pad.left) / Math.max(1, band)))));
        }}
        onPointerLeave={() => setAt(null)}
      >
        {width > 0 ? (
          <svg width={width} height={height} role="img" aria-label={label}>
            {scale.ticks.map((t) => (
              <g key={t}>
                <line className={t === 0 ? "cx-zero" : "cx-gridline"} x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
                <text className="cx-tick" x={pad.left - 10} y={y(t) + 4} textAnchor="end">
                  {fmt(tickFmt, t)}
                </text>
              </g>
            ))}
            {points.map((p, i) =>
              i % every === Math.floor(every / 2) % every || n <= 8 ? (
                <text key={p.date} className="cx-tick" x={x(i)} y={height - 8} textAnchor="middle">
                  {dayShort(p.date)}
                </text>
              ) : null,
            )}
            {kind === "bars"
              ? points.map((p, i) => {
                  const top = Math.min(y(p.v), y(0));
                  const tall = Math.max(1, Math.abs(y(p.v) - y(0)));
                  const r = Math.min(4, barW / 2, tall);
                  const left = x(i) - barW / 2;
                  // Rounded at the end away from the baseline only.
                  const d =
                    p.v >= 0
                      ? `M${left} ${top + tall}V${top + r}q0 ${-r} ${r} ${-r}h${barW - 2 * r}q${r} 0 ${r} ${r}V${top + tall}Z`
                      : `M${left} ${top}V${top + tall - r}q0 ${r} ${r} ${r}h${barW - 2 * r}q${r} 0 ${r} ${-r}V${top}Z`;
                  return <path key={p.date} className="cx-bar" data-on={at === i || undefined} data-neg={p.v < 0 || undefined} d={d} />;
                })
              : null}
            {kind === "line" ? (
              <>
                {two ? null : (
                  <path
                    className="cx-area"
                    d={`${path((p) => p.v)}L${x(n - 1).toFixed(1)} ${y(scale.lo)}L${x(0).toFixed(1)} ${y(scale.lo)}Z`}
                  />
                )}
                <path className={two ? "cx-line cx-line--soft" : "cx-line"} d={path((p) => p.v)} />
                {two ? <path className="cx-line" d={path((p) => p.v2 ?? p.v)} /> : null}
              </>
            ) : null}
            {hover && at !== null && kind === "line" ? (
              <>
                <line className="cx-cross" x1={x(at)} x2={x(at)} y1={pad.top} y2={pad.top + h} />
                <circle className={two ? "cx-dot cx-dot--soft" : "cx-dot"} cx={x(at)} cy={y(hover.v)} r={4.5} />
                {hover.v2 !== undefined ? <circle className="cx-dot" cx={x(at)} cy={y(hover.v2)} r={4.5} /> : null}
              </>
            ) : null}
          </svg>
        ) : null}
        {hover && at !== null ? (
          <div className="cx-tip" style={{ left: Math.min(Math.max(x(at), 84), Math.max(84, width - 84)) }}>
            <b>{dayLong(hover.date)}</b>
            <span>
              {two ? `${names[0]} ` : ""}
              <em>{fmt(format, hover.v)}</em>
            </span>
            {hover.v2 !== undefined ? (
              <span>
                {names[1]} <em>{fmt(format, hover.v2)}</em>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </figure>
  );
}

/** Each day's value with the average of the seven days ending on it. */
export function withAverage(points: { date: string; v: number }[], keep: number): Point[] {
  return points
    .map((p, i) => {
      const from = Math.max(0, i - 6);
      const win = points.slice(from, i + 1);
      return { ...p, v2: win.reduce((s, q) => s + q.v, 0) / win.length };
    })
    .slice(-keep);
}
