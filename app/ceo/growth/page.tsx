"use client";

// Growth: what the ad money bought. Sales per ad dollar over time, what a new customer
// costs against what the first order brings in, and the same by channel.
import { Card, Delta, Rows, TimeChart, Tile, withAverage } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { fmt } from "@/lib/ceo/format";
import { change, channelRows, merOf, periods, total } from "@/lib/ceo/pnl";

export default function GrowthPage() {
  const { days, period } = useCeo();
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
        <Card title="Sales per ad dollar" note="Net sales for each dollar of ad spend. Each day, and the 7-day average.">
          <TimeChart
            kind="line"
            format="x"
            names={["Each day", "7-day average"]}
            label={`Sales per ad dollar for the last ${period} days`}
            points={mer}
            fromZero={false}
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
    </>
  );
}
