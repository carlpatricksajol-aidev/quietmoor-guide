import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { readProof, type ProofResults } from "@/lib/proof";

export const metadata: Metadata = { title: "The 20-customer test" };

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const usd = (n: number) => `$${n < 1 ? n.toFixed(3) : n.toFixed(2)}`;

export default function ProofPage() {
  return (
    <>
      <header className="pagehead on-tint">
        <div className="wrap">
          <h1 className="h-hero">The 20-customer test</h1>
          <p className="lede">
            Twenty made-up customers with different goals, clocks and safety answers go through the same pipeline.
            Then every guide is compared with every other one, sentence by sentence.
          </p>
        </div>
      </header>
      <Suspense fallback={<p className="wrap proof__wait">Reading the results</p>}>
        <Results />
      </Suspense>
    </>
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
    <section className="section">
      <div className="wrap notice">
        <h2 className="h-section">This test has not been run with the model yet</h2>
        <div className="prose">
          <p>
            No numbers are shown here until they have been measured. The run needs a model key; it writes its
            results to a file and this page reads that file.
          </p>
          <p>
            To run it: set <code>OPENROUTER_API_KEY</code> in <code>.env.local</code>, then{" "}
            <code>npm run proof</code>.
          </p>
          <p>
            What it will report: how much any two guides share, the closest pair, the time and cost per guide, how
            many lines the checks rejected or rewrote, and the first night of all 20 guides.
          </p>
        </div>
      </div>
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
      <section className="strip" aria-label="The measured figures">
        <div className="wrap">
          <dl className="strip__figures">
            <div>
              <dt>of their sentences are shared by two guides, on average, across {r.pairs} pairs</dt>
              <dd className="strip__n">{pct(r.overlap.mean)}</dd>
            </div>
            <div>
              <dt>
                shared by the two closest guides ({r.overlap.maxPair.join(" and ")}). Identical pairs:{" "}
                {r.identicalPairs}
              </dt>
              <dd className="strip__n">{pct(r.overlap.max)}</dd>
            </div>
            <div>
              <dt>to write and check one guide, on average. Slowest: {r.seconds.max.toFixed(1)} s</dt>
              <dd className="strip__n">{r.seconds.mean.toFixed(1)} s</dd>
            </div>
            <div>
              <dt>
                {r.costUsd
                  ? `per guide. ${usd(r.costUsd.total)} for all ${r.customers}`
                  : "the provider returned no cost"}
              </dt>
              <dd className="strip__n">{r.costUsd ? usd(r.costUsd.mean) : "n/a"}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section on-tint">
        <div className="wrap measured">
          <h2 className="h-section">How it was measured</h2>
          <div className="prose">
            <p>
              Run on {when} with {r.writerModel} writing and {r.checkerModel} checking. Each guide is split into
              sentences. For two guides, the shared figure is the number of sentences that appear in both, divided
              by the number of different sentences in the two together. Times and costs are the ones recorded for
              each guide; cost is the figure the model provider returned.
            </p>
            <p>
              The checks looked at {r.checks.lines} lines that reached customers. Before that, the code rules
              rejected {r.checks.rejectedByRules} lines, the swap test had {r.checks.rewritten} rewritten and{" "}
              {r.checks.droppedGeneric} dropped, and {r.checks.backfilled} lines were filled in from the approved
              list.
            </p>
          </div>
        </div>
      </section>

      <section className="section people-section">
        <div className="wrap">
          <h2 className="h-section">All 20, first night</h2>
          <ul className="people">
          {r.guides.map((g) => (
            <li key={g.name}>
              <details>
                <summary>
                  <span className="people__name h-card">{g.name}</span>
                  <span className="people__goal">
                    wants to {g.goal} · up {g.wake}, lights out {g.bed}
                    {g.flags.length ? " · safety answers changed this plan" : ""}
                  </span>
                  <span className="people__num">
                    <span>
                      closest to {g.nearest.name}: <span className="mono">{pct(g.nearest.share)}</span>
                    </span>
                    <span className="people__bar" aria-hidden="true">
                      <i style={{ transform: `scaleX(${Math.min(1, g.nearest.share)})` }} />
                    </span>
                  </span>
                  <ChevronDown className="people__chev" size={20} strokeWidth={1.5} aria-hidden="true" />
                </summary>
                <div className="people__body">
                  <p className="people__intro">{g.intro}</p>
                  {g.safetyLines.map((s) => (
                    <p key={s} className="people__safety">
                      {s}
                    </p>
                  ))}
                  <ol className="sheet__lines">
                    {g.day1.map((l, i) => (
                      <li key={i}>
                        <span className="sheet__time mono">{l.time}</span>
                        <div>
                          <p className="sheet__what">{l.what}</p>
                          <p className="sheet__why">{l.how}</p>
                          <p className="sheet__why">{l.because}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </details>
            </li>
          ))}
          </ul>
        </div>
      </section>
    </>
  );
}
