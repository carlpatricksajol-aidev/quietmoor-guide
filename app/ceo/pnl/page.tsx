"use client";

// Profit and loss: the statement for the period beside the one before, where each $100 of
// sales went, and the same lines day by day.
import { Card, Rows } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { dayLong, fmt } from "@/lib/ceo/format";
import { afterAdsOf, change, marginOf, periods, spendOf, STATEMENT, total } from "@/lib/ceo/pnl";

export default function PnlPage() {
  const { days, period } = useCeo();
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const per100 = (n: number) => (n / t.net) * 100;
  const dollars = (n: number) => `$${per100(n).toFixed(2)}`;

  return (
    <>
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

      <Card title="Day by day" note="Newest first">
        <div className="cx-scroll cx-scroll--tall">
          <table className="cx-table">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Net sales</th>
                <th scope="col">Product, shipping, fees</th>
                <th scope="col">Ad spend</th>
                <th scope="col">Kept after ads</th>
                <th scope="col">Of net sales</th>
              </tr>
            </thead>
            <tbody>
              {[...now].reverse().map((d) => (
                <tr key={d.date}>
                  <th scope="row">{dayLong(d.date)}</th>
                  <td>{fmt("usd", d.net)}</td>
                  <td>{fmt("usd", -(d.net - marginOf(d)))}</td>
                  <td>{fmt("usd", -spendOf(d))}</td>
                  <td>
                    <b>{fmt("usd", afterAdsOf(d))}</b>
                  </td>
                  <td>{fmt("pct1", afterAdsOf(d) / d.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
