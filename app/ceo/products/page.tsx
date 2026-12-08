"use client";

// Products: each one with its picture, what it sold and what it earned after its own cost.
import { Card, Rows } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { ProductArt } from "@/components/ProductArt";
import { fmt } from "@/lib/ceo/format";
import { periods, total } from "@/lib/ceo/pnl";
import { PRODUCTS } from "@/lib/products";

export default function ProductsPage() {
  const { days, period } = useCeo();
  const { now } = periods(days, period);
  const t = total(now);
  const rows = PRODUCTS.map((p) => {
    const net = now.reduce((s, d) => s + d.productNet[p.id], 0);
    const cost = now.reduce((s, d) => s + d.productCogs[p.id], 0);
    return { p, net, units: now.reduce((s, d) => s + d.units[p.id], 0), margin: (net - cost) / net };
  }).sort((a, b) => b.net - a.net);
  const all = rows.reduce((s, r) => s + r.net, 0);
  const repeat = t.net - t.renewalNet - t.firstOrderNet;

  return (
    <>
      <ul className="cx-products">
        {rows.map(({ p, net, units, margin }, i) => (
          <li key={p.id} data-lead={i === 0 || undefined}>
            <div className="cx-products__art">
              <ProductArt id={p.id} decorative sizes="220px" />
            </div>
            <div className="cx-products__text">
              <h2>{p.name}</h2>
              <p>{p.kind}</p>
              <p className="cx-products__n">{fmt("usdShort", net)}</p>
              <span className="cx-products__track" aria-hidden="true">
                <i style={{ width: `${(net / rows[0].net) * 100}%` }} />
              </span>
              <dl>
                <div>
                  <dt>Of sales</dt>
                  <dd>{fmt("pct", net / all)}</dd>
                </div>
                <div>
                  <dt>Units</dt>
                  <dd>{fmt("num", units)}</dd>
                </div>
                <div>
                  <dt>Margin</dt>
                  <dd>{fmt("pct", margin)}</dd>
                </div>
              </dl>
            </div>
          </li>
        ))}
      </ul>

      <div className="cx-grid cx-grid--2">
        <Card title="Where the sales come from" note={`Net sales, last ${period} days`}>
          <Rows
            rows={[
              { name: "Plan renewals", sub: "People already on a plan", value: t.renewalNet, show: fmt("usdShort", t.renewalNet), kept: true },
              { name: "First orders", sub: "New customers", value: t.firstOrderNet, show: fmt("usdShort", t.firstOrderNet) },
              { name: "Bought once, again", sub: "Past customers with no plan", value: repeat, show: fmt("usdShort", repeat) },
            ]}
          />
        </Card>
        <Card title="How margin is counted here" note="So the figures above can be checked">
          <p className="cx-say cx-say--plain">
            Margin is net sales less what the product costs to make and pack. A plan&rsquo;s price is shared between
            its products by their list prices; discounts and refunds are spread over every product sold that day.
            Shipping, payment fees and ads are not in this figure: they are on the Profit and loss page.
          </p>
        </Card>
      </div>
    </>
  );
}
