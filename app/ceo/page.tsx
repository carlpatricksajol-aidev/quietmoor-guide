"use client";

// Today: one answer first (what yesterday kept after ads), then what moved, then the month.
import { Check, Minus, TriangleAlert } from "lucide-react";
import { Card, Delta, TimeChart, Tile } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { dayLong, daysInMonth, fmt, monthName } from "@/lib/ceo/format";
import { afterAdsOf, change, marginOf, newCustomersOf, profitOf, spendOf, total, whatChanged } from "@/lib/ceo/pnl";
import { MONTH_TARGET } from "@/lib/ceo/sample";

export default function TodayPage() {
  const { days, yesterday: y } = useCeo();
  const week = total(days.slice(-8, -1));
  const month = total(days.slice(-31, -1));
  const kept = afterAdsOf(y);
  const share = kept / y.net;
  const usual = month.afterAds / month.net;
  const notes = whatChanged(days);

  const mtdDays = days.filter((d) => d.date.slice(0, 7) === y.date.slice(0, 7));
  const mtd = total(mtdDays);
  const inMonth = daysInMonth(y.date);
  const pace = (mtd.net / mtdDays.length) * inMonth;

  const perDay = (n: number) => n / week.days;
  const newYesterday = newCustomersOf(y);

  return (
    <>
      <section className="cx-hero on-blue">
        <div className="cx-hero__text">
          <p className="label">Yesterday, {dayLong(y.date)}</p>
          <p className="cx-hero__n">{fmt("usd", kept)}</p>
          <p className="cx-hero__line">
            kept after ads, on {fmt("usd", y.net)} of net sales. That is {fmt("pct1", share)} of sales; the 30-day
            average is {fmt("pct1", usual)}.
          </p>
        </div>
        <div className="cx-hero__side">
          <span className="cx-hero__ghost" aria-hidden="true">
            {fmt("pct", share)}
          </span>
          <dl className="cx-mini">
            <div>
              <dt>Net sales</dt>
              <dd>{fmt("usd", y.net)}</dd>
            </div>
            <div>
              <dt>Product, shipping, fees</dt>
              <dd>{fmt("usd", -(y.net - marginOf(y)))}</dd>
            </div>
            <div>
              <dt>Ad spend</dt>
              <dd>{fmt("usd", -spendOf(y))}</dd>
            </div>
            <div data-sum>
              <dt>Kept after ads</dt>
              <dd>{fmt("usd", kept)}</dd>
            </div>
            <div>
              <dt>After team, software, rent</dt>
              <dd>{fmt("usd", profitOf(y))}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="cx-grid cx-grid--2">
        <Card title="What changed" note="Yesterday against the seven days before. Written by code from the numbers.">
          <ul className="cx-notes">
            {notes.map((n) => {
              const Icon = n.tone === "good" ? Check : n.tone === "bad" ? TriangleAlert : Minus;
              return (
                <li key={n.text} data-tone={n.tone}>
                  <i aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </i>
                  <span>
                    <b>{n.tone === "good" ? "Good. " : n.tone === "bad" ? "Look at this. " : ""}</b>
                    {n.text}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title={`${monthName(y.date)} so far`} note={`Day ${mtdDays.length} of ${inMonth}`}>
          <p className="cx-pace__n">{fmt("usdShort", mtd.net)}</p>
          <p className="cx-pace__line">
            net sales. At this rate the month ends at <b>{fmt("usdShort", pace)}</b>; the target is{" "}
            {fmt("usdShort", MONTH_TARGET)}.
          </p>
          <div className="cx-pace__bar" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (mtd.net / MONTH_TARGET) * 100)}%` }} />
            <b style={{ left: `${(mtdDays.length / inMonth) * 100}%` }} />
          </div>
          <p className="cx-pace__key">
            <span>{fmt("pct", mtd.net / MONTH_TARGET)} of target</span>
            <span>{fmt("pct", mtdDays.length / inMonth)} of the month gone</span>
          </p>
        </Card>
      </div>

      <div className="cx-tiles">
        <Tile label="Net sales" value={fmt("usd", y.net)}>
          <Delta v={change(y.net, perDay(week.net))} vs="on the 7-day average" />
        </Tile>
        <Tile label="Ad spend" value={fmt("usd", spendOf(y))}>
          <Delta v={change(spendOf(y), perDay(week.spend))} upIsGood={false} vs="on the 7-day average" />
        </Tile>
        <Tile label="Sales per ad dollar" value={`$${fmt("x", y.net / spendOf(y))}`}>
          <Delta v={change(y.net / spendOf(y), week.net / week.spend)} vs="on the 7-day average" />
        </Tile>
        <Tile label="New customers" value={fmt("num", newYesterday)}>
          <Delta v={change(newYesterday, perDay(week.newCustomers))} vs="on the 7-day average" />
        </Tile>
      </div>

      <Card title="Kept after ads, each day" note="The last 30 days. Net sales less product, shipping, fees and ad spend.">
        <TimeChart
          kind="bars"
          format="usd"
          names={["Kept after ads"]}
          label="Kept after ads for each of the last 30 days"
          points={days.slice(-30).map((d) => ({ date: d.date, v: afterAdsOf(d) }))}
        />
      </Card>
    </>
  );
}
