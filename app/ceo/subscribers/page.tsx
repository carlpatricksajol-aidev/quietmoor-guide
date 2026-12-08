"use client";

// Subscribers: how many plans are active, what they bring in each month, who leaves and
// why, and how long each month's new subscribers stay.
import type { CSSProperties } from "react";
import { Card, Delta, Rows, TimeChart, Tile } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { fmt, monthShort } from "@/lib/ceo/format";
import { activeSubsOf, change, periods, total } from "@/lib/ceo/pnl";
import { CANCEL_REASONS, type Day } from "@/lib/ceo/sample";
import { PLANS } from "@/lib/plans";

const monthly = (d: Day) => PLANS.reduce((s, p) => s + d.activeSubs[p.id] * p.monthlyPrice, 0);

export default function SubscribersPage() {
  const { days, cohorts, period, yesterday: y } = useCeo();
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const start = now[0];
  const vs = `on the ${period} days before`;
  const active = activeSubsOf(y);
  const activeBefore = activeSubsOf(before[before.length - 1]);
  // Cancellations in the period as a share of the plans active when it began, scaled to 30 days.
  const rate = (cancelled: number, base: number, n: number) => (cancelled / base) * (30 / n);
  const churn = rate(t.cancelled, activeSubsOf(start), period);
  const churnBefore = rate(b.cancelled, activeSubsOf(before[0]), period);
  const won = t.recoveredPayments / t.failedPayments;
  const steps = cohorts[0]?.kept.length ?? 0;

  return (
    <>
      <div className="cx-tiles">
        <Tile label="Active plans" value={fmt("num", active)}>
          <Delta v={change(active, activeBefore)} vs={`in ${period} days`} />
        </Tile>
        <Tile label="Plan revenue each month" value={fmt("usdShort", monthly(y))}>
          <Delta v={change(monthly(y), monthly(before[before.length - 1]))} vs={`in ${period} days`} />
        </Tile>
        <Tile label="Cancelled, per 30 days" value={fmt("pct1", churn)}>
          <Delta v={change(churn, churnBefore)} upIsGood={false} vs={vs} />
        </Tile>
        <Tile label="Failed payments won back" value={fmt("pct", won)}>
          <Delta v={change(won, b.recoveredPayments / b.failedPayments)} vs={vs} />
        </Tile>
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
          />
        </Card>
        <Card title="Plans people are on" note="Active now">
          <Rows
            rows={PLANS.map((p) => ({
              name: p.name,
              sub: `$${p.monthlyPrice} a month`,
              value: y.activeSubs[p.id],
              show: fmt("num", y.activeSubs[p.id]),
            }))}
          />
        </Card>
      </div>

      <div className="cx-grid cx-grid--wide">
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
        <Card title="Why they cancel" note="What people pick on the way out">
          <Rows rows={CANCEL_REASONS.map((r) => ({ name: r.reason, value: r.share, show: fmt("pct", r.share) }))} />
        </Card>
      </div>
    </>
  );
}
