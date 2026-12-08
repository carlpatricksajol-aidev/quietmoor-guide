"use client";

// Profit and loss: which days and weeks kept the most, and which day of the week does, then
// the statement for the period beside the one before, where each $100 of sales went, and the
// same days or weeks as a table.
import { useState } from "react";
import { Card, Rows, StackChart, type Mark } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { dayLong, dayShort, fmt } from "@/lib/ceo/format";
import { afterAdsOf, change, marginOf, periods, spendOf, STATEMENT, total } from "@/lib/ceo/pnl";
import type { Day } from "@/lib/ceo/sample";

type By = "day" | "week";

// One bar: a day, or seven days in a row. Net sales split into what it paid for and what it kept.
type Slice = { key: string; tick: string; title: string; net: number; costs: number; ads: number; kept: number };

/** The days of the period, or whole weeks of seven days ending yesterday (at least four). */
function slicesOf(days: Day[], by: By, period: number): Slice[] {
  if (by === "day") {
    return days.slice(-period).map((d) => ({
      key: d.date,
      tick: dayShort(d.date),
      title: dayLong(d.date),
      net: d.net,
      costs: d.net - marginOf(d),
      ads: spendOf(d),
      kept: afterAdsOf(d),
    }));
  }
  const weeks = Math.min(Math.floor(days.length / 7), Math.max(4, Math.floor(period / 7)));
  const out: Slice[] = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const block = days.slice(days.length - (k + 1) * 7, days.length - k * 7);
    const t = total(block);
    const first = block[0].date;
    const last = block[block.length - 1].date;
    out.push({
      key: first,
      tick: dayShort(first),
      title: `${dayShort(first)} to ${dayShort(last)}`,
      net: t.net,
      costs: t.net - t.margin,
      ads: t.spend,
      kept: t.afterAds,
    });
  }
  return out;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** What an average Monday, Tuesday ... of the period kept after ads, best first. */
function weekdaysOf(days: Day[]) {
  const acc = WEEKDAYS.map((name) => ({ name, kept: 0, net: 0, n: 0 }));
  for (const d of days) {
    const a = acc[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
    a.kept += afterAdsOf(d);
    a.net += d.net;
    a.n += 1;
  }
  return acc
    .filter((a) => a.n > 0)
    .map((a) => ({ name: a.name, n: a.n, kept: a.kept / a.n, share: a.kept / a.net }))
    .sort((a, b) => b.kept - a.kept);
}

export default function PnlPage() {
  const { days, period } = useCeo();
  const [by, setBy] = useState<By>("day");
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const per100 = (n: number) => (n / t.net) * 100;
  const dollars = (n: number) => `$${per100(n).toFixed(2)}`;

  const slices = slicesOf(days, by, period);
  let hi = 0;
  let lo = 0;
  slices.forEach((s, i) => {
    if (s.kept > slices[hi].kept) hi = i;
    if (s.kept < slices[lo].kept) lo = i;
  });
  const unit = by === "day" ? "day" : "week";
  const keptAll = slices.reduce((s, x) => s + x.kept, 0);
  const netAll = slices.reduce((s, x) => s + x.net, 0);
  const marks: Mark[] =
    slices.length >= 3
      ? [
          { i: hi, text: `Best ${unit}`, tone: "best" },
          { i: lo, text: `Lowest ${unit}`, tone: "low" },
        ]
      : [];
  const summary = [
    { label: `Best ${unit}`, s: slices[hi], best: true },
    { label: `Lowest ${unit}`, s: slices[lo], best: false },
  ];

  const weekdays = weekdaysOf(now);
  const top = weekdays[0];
  const bottom = weekdays[weekdays.length - 1];

  return (
    <>
      <div className="cx-grid cx-grid--wide">
        <Card
          title={by === "day" ? "What each day kept" : "What each week kept"}
          note={
            by === "day"
              ? `The last ${period} days. Each bar is a day's net sales; the dark part is what it kept after ads.`
              : `The last ${slices.length} weeks of seven days, the newest ending yesterday. Each bar is a week's net sales.`
          }
          aside={
            <div className="cx-seg cx-seg--small" role="group" aria-label="Show each">
              {(["day", "week"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={by === v} onClick={() => setBy(v)}>
                  {v === "day" ? "Days" : "Weeks"}
                </button>
              ))}
            </div>
          }
        >
          <StackChart
            points={slices.map((s) => ({ key: s.key, tick: s.tick, title: s.title, parts: [s.kept, s.ads, s.costs] }))}
            names={["Kept after ads", "Ad spend", "Product, shipping, fees"]}
            totalName="Net sales"
            format="usd"
            label={`Net sales for each ${unit}, split into product, shipping and fees, ad spend, and what was kept after ads`}
            marks={marks}
            best={hi}
            average={keptAll / slices.length}
            height={420}
          />
          <dl className="cx-best">
            {summary.map(({ label, s, best }) => (
              <div key={label} data-best={best || undefined} data-low={!best || undefined}>
                <dt>{label}</dt>
                <dd>
                  <b>{s.title}</b>
                  <span>
                    {fmt("usd", s.kept)} kept, {fmt("pct1", s.kept / s.net)} of sales
                  </span>
                </dd>
              </div>
            ))}
            <div>
              <dt>Average {unit}</dt>
              <dd>
                <b>{fmt("usd", keptAll / slices.length)} kept</b>
                <span>{fmt("pct1", keptAll / netAll)} of sales</span>
              </dd>
            </div>
          </dl>
        </Card>
        <Card
          title="By day of the week"
          note={period === 7 ? "Kept after ads on each of the last 7 days" : `Kept after ads on an average day, last ${period} days`}
        >
          <Rows
            rows={weekdays.map((d, i) => ({
              name: d.name,
              value: d.kept,
              show: fmt("usd", d.kept),
              sub: `${fmt("pct1", d.share)} of sales`,
              kept: i === 0,
            }))}
          />
          {weekdays.length > 1 ? (
            <p className="cx-say">
              {top.name}s keep the most after ads, {fmt("usd", top.kept)}
              {top.n > 1 ? " on average" : ""}. {bottom.name}s keep the least, {fmt("usd", bottom.kept)}:{" "}
              {fmt("pct", (top.kept - bottom.kept) / top.kept)} less than {top.name}s.
            </p>
          ) : null}
        </Card>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card title={`The last ${period} days`} note={`Beside the ${period} days before`}>
          <div className="cx-scroll">
            <table className="cx-table cx-table--pnl">
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">This period</th>
                  <th scope="col">Of net sales</th>
                  <th scope="col">Before</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {STATEMENT.map((line) => {
                  const v = t[line.key];
                  const was = b[line.key];
                  const c = change(v, was);
                  const out = line.kind === "out";
                  // A cost going up is bad news; a sum or sales line going up is good.
                  const tone = c === null || Math.abs(c) < 0.005 ? "flat" : c > 0 !== out ? "good" : "bad";
                  return (
                    <tr key={line.key} data-kind={line.kind} data-key={line.key}>
                      <th scope="row">
                        {line.name}
                        {line.note ? <small>{line.note}</small> : null}
                      </th>
                      <td>{fmt("usd", out ? -v : v)}</td>
                      <td>{fmt("pct1", v / t.net)}</td>
                      <td>{fmt("usd", out ? -was : was)}</td>
                      <td data-tone={tone}>{c === null ? "n/a" : `${c > 0 ? "+" : ""}${(c * 100).toFixed(1)}%`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Where each $100 of sales went" note={`Net sales, last ${period} days`}>
          <Rows
            max={Math.max(per100(t.cogs), per100(t.spend), per100(t.profit))}
            rows={[
              { name: "Product", value: per100(t.cogs), show: dollars(t.cogs) },
              { name: "Shipping", value: per100(t.shipping), show: dollars(t.shipping) },
              { name: "Payment fees", value: per100(t.fees), show: dollars(t.fees) },
              { name: "Ads", value: per100(t.spend), show: dollars(t.spend) },
              { name: "Team, software, rent", value: per100(t.fixed), show: dollars(t.fixed) },
              { name: "Profit", value: per100(t.profit), show: dollars(t.profit), kept: true },
            ]}
          />
        </Card>
      </div>

      <Card title={by === "day" ? "Day by day" : "Week by week"} note="The numbers behind the chart, newest first">
        <div className="cx-scroll cx-scroll--tall">
          <table className="cx-table">
            <thead>
              <tr>
                <th scope="col">{by === "day" ? "Day" : "Week"}</th>
                <th scope="col">Net sales</th>
                <th scope="col">Product, shipping, fees</th>
                <th scope="col">Ad spend</th>
                <th scope="col">Kept after ads</th>
                <th scope="col">Of net sales</th>
              </tr>
            </thead>
            <tbody>
              {[...slices].reverse().map((s) => (
                <tr key={s.key}>
                  <th scope="row">{s.title}</th>
                  <td>{fmt("usd", s.net)}</td>
                  <td>{fmt("usd", -s.costs)}</td>
                  <td>{fmt("usd", -s.ads)}</td>
                  <td>
                    <b>{fmt("usd", s.kept)}</b>
                  </td>
                  <td>{fmt("pct1", s.kept / s.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
