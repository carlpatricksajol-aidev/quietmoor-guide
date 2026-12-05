import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { readProof, type ProofResults } from "@/lib/proof";

export const metadata: Metadata = { title: "The 20-customer test" };

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const usd = (n: number) => `$${n < 1 ? n.toFixed(3) : n.toFixed(2)}`;

export default function ProofPage() {
  return (
    <div className="wrap proof enter">
      <header className="page-head">
        <h1>The 20-customer test</h1>
        <p className="lede">
          Twenty made-up customers with different goals, clocks and safety answers go through the
          same pipeline. Then every guide is compared with every other one, sentence by sentence.
        </p>
      </header>
      <Suspense fallback={<p className="muted">Reading the results</p>}>
        <Results />
      </Suspense>
    </div>
  );
}

async function Results() {
  await connection(); // read the file on each request, so a new run shows without a rebuild
  const r = await readProof();
  if (!r) return <NotRunYet />;
  return <Run r={r} />;
}

function NotRunYet() {
  return (
    <section className="notice">
      <h2>This test has not been run with the model yet</h2>
      <p>
        No numbers are shown here until they have been measured. The run needs a model key; it
        writes its results to a file and this page reads that file.
      </p>
      <p>
        To run it: set <code>OPENROUTER_API_KEY</code> in <code>.env.local</code>, then{" "}
        <code>npm run proof</code>.
      </p>
      <p>
        What it will report: how much any two guides share, the closest pair, the time and cost per
        guide, how many lines the checks rejected or rewrote, and the first night of all 20 guides.
      </p>
    </section>
  );
}

function Run({ r }: { r: ProofResults }) {
  const when = new Date(r.generatedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <>
      <dl className="figures">
        <div>
          <dt>Shared between two guides, on average</dt>
          <dd>{pct(r.overlap.mean)}</dd>
          <dd className="figures__note">of their sentences, across {r.pairs} pairs</dd>
        </div>
        <div>
          <dt>The two closest guides</dt>
          <dd>{pct(r.overlap.max)}</dd>
          <dd className="figures__note">
            {r.overlap.maxPair.join(" and ")} · {r.identicalPairs} identical pairs
          </dd>
        </div>
        <div>
          <dt>Time per guide</dt>
          <dd>{r.seconds.mean.toFixed(1)} s</dd>
          <dd className="figures__note">slowest {r.seconds.max.toFixed(1)} s</dd>
        </div>
        <div>
          <dt>Cost per guide</dt>
          <dd>{r.costUsd ? usd(r.costUsd.mean) : "not reported"}</dd>
          <dd className="figures__note">
            {r.costUsd ? `${usd(r.costUsd.total)} for all ${r.customers}` : "the provider returned no cost"}
          </dd>
        </div>
      </dl>

      <section className="proof__block">
        <h2>How it was measured</h2>
        <p>
          Run on {when} with {r.writerModel} writing and {r.checkerModel} checking. Each guide is
          split into sentences. For two guides, the shared figure is the number of sentences that
          appear in both, divided by the number of different sentences in the two together. Times and
          costs are the ones recorded for each guide; cost is the figure the model provider returned.
        </p>
        <p>
          The checks looked at {r.checks.lines} lines that reached customers. Before that, the code
          rules rejected {r.checks.rejectedByRules} lines, the swap test had {r.checks.rewritten}{" "}
          rewritten and {r.checks.droppedGeneric} dropped, and {r.checks.backfilled} lines were
          filled in from the approved list.
        </p>
      </section>

      <section className="proof__block">
        <h2>All 20, first night</h2>
        <ul className="people">
          {r.guides.map((g) => (
            <li key={g.name}>
              <details>
                <summary>
                  <span className="people__name">{g.name}</span>
                  <span className="people__goal">
                    wants to {g.goal} · up {g.wake}, lights out {g.bed}
                    {g.flags.length ? " · safety answers changed this plan" : ""}
                  </span>
                  <span className="people__num">
                    closest to {g.nearest.name}: {pct(g.nearest.share)}
                    <span className="people__bar" aria-hidden="true">
                      <i style={{ transform: `scaleX(${Math.min(1, g.nearest.share)})` }} />
                    </span>
                  </span>
                </summary>
                <div className="people__body">
                  <p>{g.intro}</p>
                  {g.safetyLines.map((s) => (
                    <p key={s} className="people__safety">
                      {s}
                    </p>
                  ))}
                  <ol className="rail rail--compact">
                    {g.day1.map((l, i) => (
                      <li key={i} className="rail__row">
                        <span className="rail__time">{l.time}</span>
                        <div className="rail__body">
                          <p className="rail__what">{l.what}</p>
                          <p className="rail__how">{l.how}</p>
                          <p className="rail__why">{l.because}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
