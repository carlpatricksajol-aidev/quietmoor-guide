"use client";

// Subscribers: are people staying? Plans started and ended each day or week, which plan grows,
// how many are active and why people leave, how long each month's new subscribers stay, and
// the days or weeks as a table.
import { useState, type CSSProperties } from "react";
import { Card, Delta, Rows, StackChart, Standouts, Switch, TimeChart, Tile, type Mark } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { fmt, monthShort } from "@/lib/ceo/format";
import { activeSubsOf, change, extremes, groupsOf, periods, total, type By } from "@/lib/ceo/pnl";
import { CANCEL_REASONS, type Day } from "@/lib/ceo/sample";
import { PLANS } from "@/lib/plans";

const monthly = (d: Day) => PLANS.reduce((s, p) => s + d.activeSubs[p.id] * p.monthlyPrice, 0);
/** A count with its sign: +312, -40, 0. */
const signed = (n: number) => `${n > 0 ? "+" : ""}${fmt("num", n)}`;

export default function SubscribersPage() {
  const { days, cohorts, period, yesterday: y } = useCeo();
  const [by, setBy] = useState<By>("day");
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const start = now[0];
  const vs = `on the ${period} days before`;
  const active = activeSubsOf(y);
  const base = before[before.length - 1]; // the day before the period began
  const activeBefore = activeSubsOf(base);
  // Cancellations in the period as a share of the plans active when it began, scaled to 30 days.
  const rate = (cancelled: number, from: number, n: number) => (cancelled / from) * (30 / n);
  const churn = rate(t.cancelled, activeSubsOf(start), period);
  const churnBefore = rate(b.cancelled, activeSubsOf(before[0]), period);
  const won = t.recoveredPayments / t.failedPayments;
  const steps = cohorts[0]?.kept.length ?? 0;

  // One bar a day or a week: plans started go up from zero, plans ended go down, and the
  // mark across the bar is what the two leave.
  const slices = groupsOf(days, by, period).map((g) => {
    const x = total(g.days);
    return { ...g, x, net: x.newSubs - x.cancelled, active: activeSubsOf(g.days[g.days.length - 1]) };
  });
  const { hi, lo } = extremes(slices.map((s) => s.net));
  const unit = by;
  const netAll = slices.reduce((s, x) => s + x.net, 0);
  const marks: Mark[] =
    slices.length >= 3
      ? [
          { i: hi, text: `Best ${unit}`, tone: "best" },
          { i: lo, text: `Lowest ${unit}`, tone: "low" },
        ]
      : [];
  const line = (s: (typeof slices)[number]) => `${signed(s.net)} plans added`;

  // Which plan grew most over the period, from the plans active the day before it began.
  const plans = PLANS.map((p) => ({
    name: p.name,
    price: p.monthlyPrice,
    active: y.activeSubs[p.id],
    grew: y.activeSubs[p.id] - base.activeSubs[p.id],
    from: base.activeSubs[p.id],
  })).sort((p, q) => q.grew - p.grew);
  const most = plans[0];
  const least = plans[plans.length - 1];
  const fastest = [...plans].sort((p, q) => q.grew / q.from - p.grew / p.from)[0];

  return (
    <>
      <div className="cx-tiles">
        <Tile label="Active plans" value={fmt("num", active)}>
          <Delta v={change(active, activeBefore)} vs={`in ${period} days`} />
        </Tile>
        <Tile label="Plan revenue each month" value={fmt("usdShort", monthly(y))}>
          <Delta v={change(monthly(y), monthly(base))} vs={`in ${period} days`} />
        </Tile>
        <Tile label="Cancelled, per 30 days" value={fmt("pct1", churn)}>
          <Delta v={change(churn, churnBefore)} upIsGood={false} vs={vs} />
        </Tile>
        <Tile label="Failed payments won back" value={fmt("pct", won)}>
          <Delta v={change(won, b.recoveredPayments / b.failedPayments)} vs={vs} />
        </Tile>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card
          title={by === "day" ? "Plans started and ended, each day" : "Plans started and ended, each week"}
          note={
            by === "day"
              ? `The last ${period} days. Started above the line, ended below it; the dot is what the day added.`
              : `The last ${slices.length} weeks of seven days, the newest ending yesterday. The dot is what the week added.`
          }
          aside={
            <Switch
              label="Show each"
              value={by}
              onChange={setBy}
              options={[
                { v: "day", name: "Days" },
                { v: "week", name: "Weeks" },
              ]}
            />
          }
        >
          <StackChart
            points={slices.map((s) => ({ key: s.key, tick: s.tick, title: s.title, parts: [s.x.newSubs, -s.x.cancelled] }))}
            names={["Started", "Ended"]}
            totalName="Plans added"
            format="num"
            label={`Plans started and ended each ${unit}, and what each ${unit} added`}
            dots={slices.map((s) => s.net)}
            dotName="Plans added"
            marks={marks}
            best={hi}
            average={netAll / slices.length}
            height={300}
            tip={(i) => {
              const s = slices[i];
              return [
                ["Started", fmt("num", s.x.newSubs)],
                ["Ended", fmt("num", s.x.cancelled)],
                ["Plans added", signed(s.net)],
                ["Active at the end", fmt("num", s.active)],
                ["Failed payments", fmt("num", s.x.failedPayments)],
                ["Won back", `${fmt("num", s.x.recoveredPayments)} (${fmt("pct", s.x.recoveredPayments / s.x.failedPayments)})`],
              ];
            }}
          />
          <Standouts
            items={[
              { label: `Best ${unit}`, title: slices[hi].title, line: line(slices[hi]), tone: "best" },
              { label: `Lowest ${unit}`, title: slices[lo].title, line: line(slices[lo]), tone: "low" },
              {
                label: `Average ${unit}`,
                title: `${signed(Math.round(netAll / slices.length))} plans added`,
                line: `${fmt("num", slices.reduce((s, x) => s + x.x.newSubs, 0) / slices.length)} started, ${fmt("num", slices.reduce((s, x) => s + x.x.cancelled, 0) / slices.length)} ended`,
              },
            ]}
          />
        </Card>
        <Card title="Which plan grew" note={`Active plans added in the last ${period} days`}>
          <Rows
            rows={plans.map((p, i) => ({
              name: p.name,
              sub: `${fmt("num", p.active)} active, $${p.price} a month`,
              value: Math.max(0, p.grew),
              show: signed(p.grew),
              kept: i === 0 && p.grew > 0,
            }))}
          />
          {plans.length > 1 ? (
            <p className="cx-say">
              {most.name} added the most plans, {signed(most.grew)} ({fmt("pct1", most.grew / most.from)}). {least.name}{" "}
              {least.grew >= 0 ? "added the fewest" : "shrank"}, {signed(least.grew)} ({fmt("pct1", least.grew / least.from)}).
              {fastest !== most ? ` For its size, ${fastest.name} grew fastest: ${fmt("pct1", fastest.grew / fastest.from)}.` : ""}
            </p>
          ) : null}
        </Card>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card title="Active plans" note={`${fmt("num", t.newSubs)} started and ${fmt("num", t.cancelled)} ended in the last ${period} days`}>
          <TimeChart
            kind="line"
            format="num"
            names={["Active plans"]}
            label={`Active plans for the last ${period} days`}
            points={now.map((d) => ({ date: d.date, v: activeSubsOf(d) }))}
            fromZero={false}
            height={240}
          />
        </Card>
        <Card title="Why they cancel" note="What people pick on the way out">
          <Rows rows={CANCEL_REASONS.map((r) => ({ name: r.reason, value: r.share, show: fmt("pct", r.share) }))} />
        </Card>
      </div>

      <Card title="How long they stay" note="Of each month's new subscribers, the share still active after each month">
        <div className="cx-scroll">
          <table className="cx-table cx-cohort">
            <thead>
              <tr>
                <th scope="col">Started</th>
                <th scope="col">New plans</th>
                {Array.from({ length: steps }, (_, i) => (
                  <th scope="col" key={i}>
                    Month {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c) => (
                <tr key={c.month}>
                  <th scope="row">{monthShort(c.month)}</th>
                  <td>{fmt("num", c.started)}</td>
                  {c.kept.map((k, i) =>
                    k === null ? (
                      <td key={i} className="cx-cohort__none">
                        <span className="sr-only">Not yet</span>
                      </td>
                    ) : (
                      // One hue, deeper where more stayed: 55% is the palest step, 90% the deepest.
                      <td key={i} style={{ "--k": Math.min(1, Math.max(0, (k - 0.55) / 0.35)) } as CSSProperties} data-deep={k > 0.72 || undefined}>
                        {fmt("pct", k)}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={by === "day" ? "Day by day" : "Week by week"} note="The numbers behind the chart, newest first">
        <div className="cx-scroll cx-scroll--tall">
          <table className="cx-table">
            <thead>
              <tr>
                <th scope="col">{by === "day" ? "Day" : "Week"}</th>
                <th scope="col">Started</th>
                <th scope="col">Ended</th>
                <th scope="col">Plans added</th>
                <th scope="col">Active at the end</th>
                <th scope="col">Failed payments</th>
                <th scope="col">Won back</th>
              </tr>
            </thead>
            <tbody>
              {[...slices].reverse().map((s) => (
                <tr key={s.key}>
                  <th scope="row">{s.title}</th>
                  <td>{fmt("num", s.x.newSubs)}</td>
                  <td>{fmt("num", -s.x.cancelled)}</td>
                  <td>
                    <b>{signed(s.net)}</b>
                  </td>
                  <td>{fmt("num", s.active)}</td>
                  <td>{fmt("num", s.x.failedPayments)}</td>
                  <td>{fmt("pct", s.x.recoveredPayments / s.x.failedPayments)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
