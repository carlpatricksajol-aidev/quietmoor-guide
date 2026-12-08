"use client";

// The quiz: the path from a visit to a plan (sample numbers), then the figures counted
// from this demo's own database, where every quiz taken on the site is stored.
import Link from "next/link";
import { Card, Delta, Rows, TimeChart, Tile, withAverage } from "@/components/ceo/Charts";
import { useCeo } from "@/components/ceo/Shell";
import { fmt } from "@/lib/ceo/format";
import { GOAL_NAME } from "@/lib/ceo/live";
import { change, periods, total } from "@/lib/ceo/pnl";

export default function QuizPage() {
  const { days, period, live } = useCeo();
  const { now, before } = periods(days, period);
  const t = total(now);
  const b = total(before);
  const vs = `on the ${period} days before`;
  const steps = [
    { name: "Visited the site", n: t.sessions },
    { name: "Started the quiz", n: t.quizStarts },
    { name: "Finished it and got a guide", n: t.quizDone },
    { name: "Became a customer", n: t.newCustomers },
    { name: "Started a plan", n: t.newSubs },
  ];
  const finish = withAverage(
    days.slice(-(period + 6)).map((d) => ({ date: d.date, v: d.quizDone / d.quizStarts })),
    period,
  );

  return (
    <>
      <div className="cx-tiles">
        <Tile label="Quizzes finished" value={fmt("num", t.quizDone)}>
          <Delta v={change(t.quizDone, b.quizDone)} vs={vs} />
        </Tile>
        <Tile label="Finish rate" value={fmt("pct1", t.quizDone / t.quizStarts)}>
          <Delta v={change(t.quizDone / t.quizStarts, b.quizDone / b.quizStarts)} vs={vs} />
        </Tile>
        <Tile label="Guide to customer" value={fmt("pct1", t.newCustomers / t.quizDone)}>
          <Delta v={change(t.newCustomers / t.quizDone, b.newCustomers / b.quizDone)} vs={vs} />
        </Tile>
        <Tile label="New customers on a plan" value={fmt("pct", t.newSubs / t.newCustomers)}>
          <Delta v={change(t.newSubs / t.newCustomers, b.newSubs / b.newCustomers)} vs={vs} />
        </Tile>
      </div>

      <div className="cx-grid cx-grid--wide">
        <Card title="From a visit to a plan" note={`Last ${period} days. The share is of the step before.`}>
          <ol className="cx-funnel">
            {steps.map((s, i) => (
              <li key={s.name}>
                <span className="cx-funnel__name">{s.name}</span>
                <span className="cx-funnel__n">{fmt("num", s.n)}</span>
                <span className="cx-funnel__rate">{i === 0 ? "" : fmt("pct1", s.n / steps[i - 1].n)}</span>
                <span className="cx-funnel__track" aria-hidden="true">
                  <i style={{ width: `${Math.max(0.6, (s.n / steps[0].n) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Finish rate" note="Of the quizzes started, the share finished. Each day, and the 7-day average.">
          <TimeChart
            kind="line"
            format="pct1"
            names={["Each day", "7-day average"]}
            label={`Quiz finish rate for the last ${period} days`}
            points={finish}
            fromZero={false}
            height={240}
          />
        </Card>
      </div>

      <section className="cx-livebox on-ink">
        <header>
          <p className="cx-live">Live</p>
          <h2>Counted from this demo&rsquo;s own database</h2>
          <p>
            Every quiz taken on this site is stored, with what the guide cost and what the checks threw out. These
            figures are real and small: the only customers so far are testers.{" "}
            <Link href="/quiz">Take the quiz</Link> and the first number goes up by one.
          </p>
        </header>
        {live === null ? (
          <p className="cx-livebox__none">The database could not be read just now.</p>
        ) : live.guides === 0 ? (
          <p className="cx-livebox__none">No quiz has been taken on this copy of the site yet.</p>
        ) : (
          <div className="cx-livebox__grid">
            <dl className="cx-livebox__figures">
              <div>
                <dt>Guides written</dt>
                <dd>{fmt("num", live.guides)}</dd>
                <dd className="cx-livebox__sub">{fmt("num", live.last7)} in the last 7 days</dd>
              </div>
              <div>
                <dt>Time to write one</dt>
                <dd>{live.meanSeconds === null ? "n/a" : `${live.meanSeconds.toFixed(0)} s`}</dd>
                <dd className="cx-livebox__sub">average, written by the model</dd>
              </div>
              <div>
                <dt>Cost of one</dt>
                <dd>{live.meanCost === null ? "n/a" : `$${live.meanCost.toFixed(3)}`}</dd>
                <dd className="cx-livebox__sub">${live.totalCost.toFixed(2)} spent in all</dd>
              </div>
              <div>
                <dt>Lines the checks stopped</dt>
                <dd>{fmt("num", live.rejected + live.rewritten)}</dd>
                <dd className="cx-livebox__sub">
                  {fmt("num", live.rejected)} by code rules, {fmt("num", live.rewritten)} sent back as generic
                </dd>
              </div>
              <div>
                <dt>Safety answer was yes</dt>
                <dd>{fmt("num", live.safetyYes)}</dd>
                <dd className="cx-livebox__sub">guides with the product steps removed</dd>
              </div>
              <div>
                <dt>Steps ticked as done</dt>
                <dd>{fmt("num", live.ticked)}</dd>
                <dd className="cx-livebox__sub">in {fmt("num", live.withTick)} {live.withTick === 1 ? "guide" : "guides"}</dd>
              </div>
            </dl>
            <div className="cx-livebox__goals">
              <h3>What they wanted</h3>
              <Rows rows={live.goals.map((g) => ({ name: GOAL_NAME[g.goal], value: g.count, show: fmt("num", g.count) }))} />
            </div>
          </div>
        )}
      </section>
    </>
  );
}
