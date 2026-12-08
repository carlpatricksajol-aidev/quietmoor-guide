"use client";

// Growth: what the ad money bought. What a new customer cost each day or week, and on each
// paid channel; sales per ad dollar over time; what a new customer costs against what the
// first order brings in; then the channels and the days or weeks as tables.
import { useState } from "react";
import {
  Card,
  Delta,
  Rows,
  StackChart,
  Standouts,
  Switch,
  TimeChart,
  Tile,
  withAverage,
  type Mark,
} from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { fmt } from "@/lib/ceo/format";
import { change, channelRows, extremes, groupsOf, merOf, periods, total, type By } from "@/lib/ceo/pnl";
import { CHANNEL_NAME, PAID } from "@/lib/ceo/sample";

export default function GrowthPage() {
  const { days, period } = useCeo();
  const [by, setBy] = useState<By>("day");
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const vs = `on the ${period} days before`;
  const cost = t.paidSpend / t.paidNewCustomers;
  const costBefore = b.paidSpend / b.paidNewCustomers;
  const first = t.firstOrderNet / t.newCustomers;
  const rows = channelRows(now);
  const maxSpend = Math.max(...rows.map((r) => r.spend));
  const mer = withAverage(
    days.slice(-(period + 6)).map((d) => ({ date: d.date, v: merOf(d) })),
    period,
  );

  // One bar a day or a week: what each new customer from the paid channels cost.
  const slices = groupsOf(days, by, period).map((g) => {
    const x = total(g.days);
    const channels = PAID.map((c) => {
      const spend = g.days.reduce((s, d) => s + d.spend[c], 0);
      const won = g.days.reduce((s, d) => s + d.newCustomers[c], 0);
      return { c, spend, won, each: won > 0 ? spend / won : NaN };
    });
    return { ...g, x, channels, each: x.paidSpend / x.paidNewCustomers };
  });
  const { hi, lo } = extremes(slices.map((s) => s.each));
  const unit = by;
  const spendAll = slices.reduce((s, x) => s + x.x.paidSpend, 0);
  const wonAll = slices.reduce((s, x) => s + x.x.paidNewCustomers, 0);
  const marks: Mark[] =
    slices.length >= 3
      ? [
          { i: lo, text: `Cheapest ${unit}`, tone: "best" },
          { i: hi, text: `Costliest ${unit}`, tone: "low" },
        ]
      : [];
  const line = (s: (typeof slices)[number]) =>
    `${fmt("usd2", s.each)} each, ${fmt("num", s.x.paidNewCustomers)} customers`;

  // The paid channels, cheapest first; the unpaid ones bring customers with no ad spend.
  const paid = rows
    .filter((r) => PAID.includes(r.id) && r.costPerNew !== null)
    .sort((p, q) => (p.costPerNew ?? 0) - (q.costPerNew ?? 0));
  const cheap = paid[0];
  const dear = paid[paid.length - 1];
  const unpaidNew = rows.filter((r) => !PAID.includes(r.id)).reduce((s, r) => s + r.newCustomers, 0);

  return (
    <>
      <div className="cx-tiles">
        <Tile label="Ad spend" value={fmt("usdShort", t.spend)}>
          <Delta v={change(t.spend, b.spend)} upIsGood={false} vs={vs} />
        </Tile>
        <Tile label="Sales per ad dollar" value={`$${fmt("x", t.net / t.spend)}`}>
          <Delta v={change(t.net / t.spend, b.net / b.spend)} vs={vs} />
        </Tile>
        <Tile label="New customers" value={fmt("num", t.newCustomers)}>
          <Delta v={change(t.newCustomers, b.newCustomers)} vs={vs} />
        </Tile>
        <Tile label="Cost of a new customer, paid" value={fmt("usd2", cost)}>
          <Delta v={change(cost, costBefore)} upIsGood={false} vs={vs} />
        </Tile>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card
          title={by === "day" ? "What a new customer cost, each day" : "What a new customer cost, each week"}
          note={
            by === "day"
              ? `The last ${period} days. Ad spend on Meta, Google and TikTok over the new customers they brought. Lower is better.`
              : `The last ${slices.length} weeks of seven days, the newest ending yesterday. Lower is better.`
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
            points={slices.map((s) => ({ key: s.key, tick: s.tick, title: s.title, parts: [s.each] }))}
            names={["Cost of a new customer"]}
            totalName="Cost of a new customer"
            format="usd"
            label={`What a new customer from the paid channels cost, each ${unit}`}
            legend={false}
            marks={marks}
            best={lo}
            average={spendAll / wonAll}
            height={300}
            tip={(i) => {
              const s = slices[i];
              return [
                ["Cost of a new customer", fmt("usd2", s.each)],
                ["New customers from ads", fmt("num", s.x.paidNewCustomers)],
                ["Ad spend", fmt("usd", s.x.paidSpend)],
                ...s.channels.map((c): [string, string] => [`${CHANNEL_NAME[c.c]}, each`, fmt("usd2", c.each)]),
                ["Sales per ad dollar", `$${fmt("x", s.x.net / s.x.spend)}`],
              ];
            }}
          />
          <Standouts
            items={[
              { label: `Cheapest ${unit}`, title: slices[lo].title, line: line(slices[lo]), tone: "best" },
              { label: `Costliest ${unit}`, title: slices[hi].title, line: line(slices[hi]), tone: "low" },
              {
                label: `Average ${unit}`,
                title: `${fmt("usd2", spendAll / wonAll)} each`,
                line: `${fmt("num", wonAll / slices.length)} customers a ${unit}`,
              },
            ]}
          />
        </Card>
        <Card title="Cost by channel" note={`What a new customer cost on each paid channel, last ${period} days`}>
          <Rows
            rows={paid.map((r, i) => ({
              name: r.name,
              value: r.costPerNew ?? 0,
              show: fmt("usd2", r.costPerNew ?? 0),
              sub: `${fmt("num", r.newCustomers)} new customers from ${fmt("usd", r.spend)}`,
              kept: i === 0,
            }))}
          />
          {paid.length > 1 ? (
            <p className="cx-say">
              {cheap.name} brings new customers cheapest, {fmt("usd2", cheap.costPerNew ?? 0)} each. {dear.name} costs the
              most, {fmt("usd2", dear.costPerNew ?? 0)}: {fmt("pct", ((dear.costPerNew ?? 0) - (cheap.costPerNew ?? 0)) / (cheap.costPerNew ?? 1))}{" "}
              more. Email and SMS, direct visits and search brought {fmt("num", unpaidNew)} more,{" "}
              {fmt("pct", unpaidNew / t.newCustomers)} of all new customers, without paid ads.
            </p>
          ) : null}
        </Card>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card title="Sales per ad dollar" note="Net sales for each dollar of ad spend. Each day, and the 7-day average.">
          <TimeChart
            kind="line"
            format="x"
            names={["Each day", "7-day average"]}
            label={`Sales per ad dollar for the last ${period} days`}
            points={mer}
            fromZero={false}
            height={240}
          />
        </Card>
        <Card title="Does the first order pay for the customer?" note="Per new customer">
          <Rows
            rows={[
              { name: "Cost to win them", sub: "Paid channels", value: cost, show: fmt("usd2", cost) },
              { name: "Net sales, first order", value: first, show: fmt("usd2", first), kept: first >= cost },
            ]}
          />
          <p className="cx-say">
            {first >= cost
              ? `The first order brings in ${fmt("usd2", first - cost)} more than the customer cost to win, before product and shipping.`
              : `The first order falls ${fmt("usd2", cost - first)} short of what the customer cost to win. The plan renewals have to earn it back.`}
          </p>
        </Card>
      </div>

      <Card title="By channel" note={`Last ${period} days`}>
        <div className="cx-scroll">
          <table className="cx-table">
            <thead>
              <tr>
                <th scope="col">Channel</th>
                <th scope="col">Spend</th>
                <th scope="col" className="cx-table__bar" aria-hidden="true" />
                <th scope="col">New customers</th>
                <th scope="col">Share of new customers</th>
                <th scope="col">Cost of each</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th>
                  <td>{fmt("usd", r.spend)}</td>
                  <td className="cx-table__bar" aria-hidden="true">
                    <i style={{ width: `${(r.spend / maxSpend) * 100}%` }} />
                  </td>
                  <td>{fmt("num", r.newCustomers)}</td>
                  <td>{fmt("pct", r.newCustomers / t.newCustomers)}</td>
                  <td>{r.costPerNew === null ? "No spend" : <b>{fmt("usd2", r.costPerNew)}</b>}</td>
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
                <th scope="col">Ad spend</th>
                <th scope="col">New customers from ads</th>
                <th scope="col">Cost of each</th>
                <th scope="col">All new customers</th>
                <th scope="col">Sales per ad dollar</th>
              </tr>
            </thead>
            <tbody>
              {[...slices].reverse().map((s) => (
                <tr key={s.key}>
                  <th scope="row">{s.title}</th>
                  <td>{fmt("usd", s.x.paidSpend)}</td>
                  <td>{fmt("num", s.x.paidNewCustomers)}</td>
                  <td>
                    <b>{fmt("usd2", s.each)}</b>
                  </td>
                  <td>{fmt("num", s.x.newCustomers)}</td>
                  <td>${fmt("x", s.x.net / s.x.spend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
