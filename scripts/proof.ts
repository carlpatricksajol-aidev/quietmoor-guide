// npm run proof
// Makes a guide for each of the 20 test customers, then measures how much any two guides
// share, how long a guide takes and what it costs. The numbers go to proof/results.json and
// the /proof page reads them. Every number is measured in this run; nothing is typed in.
//
// With no OPENROUTER_API_KEY the stand-in writer runs. That is useful to test this script,
// but it says nothing about the model, so the result goes to proof/results.standin.json,
// which the page does not show.
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { CHECKER_MODEL, hasModelKey, WRITER_MODEL } from "@/lib/model/openrouter";
import { renderGuide } from "@/lib/pipeline/7-render";
import { normalise } from "@/lib/pipeline/2-profile";
import { makeGuide } from "@/lib/pipeline/run";
import { GOAL_LABEL } from "@/lib/quiz/questions";
import type { ProofResults } from "@/lib/proof";
import type { StoredGuide } from "@/lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PARALLEL = 4;

function sentences(g: StoredGuide): Set<string> {
  const out = new Set<string>();
  for (const i of g.items) {
    for (const part of [i.what, ...i.how.split(/(?<=[.!?])\s+/), i.because]) {
      const s = normalise(part);
      if (s) out.add(s);
    }
  }
  return out;
}

// Of all the sentences in two guides, the share that appears in both.
function overlap(a: Set<string>, b: Set<string>): number {
  let both = 0;
  for (const s of a) if (b.has(s)) both++;
  const all = a.size + b.size - both;
  return all === 0 ? 0 : both / all;
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

async function main() {
  const withModel = hasModelKey();
  console.log(
    withModel
      ? `Writer ${WRITER_MODEL()}, checker ${CHECKER_MODEL()}, ${TEST_CUSTOMERS.length} customers`
      : `No OPENROUTER_API_KEY: running the stand-in writer for ${TEST_CUSTOMERS.length} customers`,
  );

  const guides: StoredGuide[] = new Array(TEST_CUSTOMERS.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < TEST_CUSTOMERS.length) {
        const i = next++;
        guides[i] = await makeGuide(TEST_CUSTOMERS[i]);
        const g = guides[i];
        console.log(
          `  ${String(i + 1).padStart(2)} ${g.profile.firstName.padEnd(8)} ${g.writer.padEnd(8)} ${g.items.length} lines, ${(g.ms / 1000).toFixed(1)} s` +
            (g.usage?.costUsd != null ? `, $${g.usage.costUsd.toFixed(4)}` : ""),
        );
      }
    }),
  );

  const sets = guides.map(sentences);
  const pairs: { a: number; b: number; share: number }[] = [];
  for (let a = 0; a < guides.length; a++) {
    for (let b = a + 1; b < guides.length; b++) pairs.push({ a, b, share: overlap(sets[a], sets[b]) });
  }
  const top = [...pairs].sort((x, y) => y.share - x.share)[0];
  const allModel = guides.every((g) => g.writer === "model");
  const costs = guides.map((g) => g.usage?.costUsd).filter((c): c is number => typeof c === "number");

  const results: ProofResults = {
    generatedAt: new Date().toISOString(),
    writer: allModel ? "model" : "stand-in",
    writerModel: allModel ? WRITER_MODEL() : null,
    checkerModel: allModel ? CHECKER_MODEL() : null,
    customers: guides.length,
    pairs: pairs.length,
    identicalPairs: pairs.filter((p) => p.share === 1).length,
    overlap: {
      mean: round(mean(pairs.map((p) => p.share))),
      median: round(median(pairs.map((p) => p.share))),
      max: round(top.share),
      maxPair: [guides[top.a].profile.firstName, guides[top.b].profile.firstName],
    },
    seconds: {
      mean: round(mean(guides.map((g) => g.ms)) / 1000, 1),
      max: round(Math.max(...guides.map((g) => g.ms)) / 1000, 1),
    },
    costUsd:
      costs.length === guides.length ? { mean: round(mean(costs), 4), total: round(costs.reduce((s, c) => s + c, 0), 4) } : null,
    tokens: allModel
      ? {
          meanIn: Math.round(mean(guides.map((g) => g.usage?.promptTokens ?? 0))),
          meanOut: Math.round(mean(guides.map((g) => g.usage?.completionTokens ?? 0))),
          meanCalls: round(mean(guides.map((g) => g.usage?.calls ?? 0)), 1),
        }
      : null,
    checks: {
      lines: guides.reduce((s, g) => s + g.items.length, 0),
      rejectedByRules: guides.reduce((s, g) => s + g.checks.rejected.length, 0),
      rewritten: guides.reduce((s, g) => s + g.checks.rewritten, 0),
      droppedGeneric: guides.reduce((s, g) => s + g.checks.droppedGeneric, 0),
      backfilled: guides.reduce((s, g) => s + g.checks.backfilled, 0),
    },
    guides: guides.map((g, i) => {
      const near = pairs.filter((p) => p.a === i || p.b === i).sort((x, y) => y.share - x.share)[0];
      const other = guides[near.a === i ? near.b : near.a];
      const view = renderGuide(g, new Set());
      return {
        name: g.profile.firstName,
        goal: GOAL_LABEL[g.profile.goal],
        wake: view.wake,
        bed: view.bed,
        flags: g.profile.flags,
        lines: g.items.length,
        seconds: round(g.ms / 1000, 1),
        costUsd: g.usage?.costUsd ?? null,
        nearest: { name: other.profile.firstName, share: round(near.share) },
        intro: g.intro,
        safetyLines: g.safetyLines,
        day1: (view.days[0]?.lines ?? []).map((l) => ({
          time: l.time,
          what: l.what,
          how: l.how,
          because: l.because,
        })),
      };
    }),
  };

  const file = path.join("proof", allModel ? "results.json" : "results.standin.json");
  await mkdir("proof", { recursive: true });
  await writeFile(file, `${JSON.stringify(results, null, 1)}\n`, "utf8");
  console.log(
    `\n${pairs.length} pairs: mean overlap ${(results.overlap.mean * 100).toFixed(1)}%, highest ${(results.overlap.max * 100).toFixed(1)}% (${results.overlap.maxPair.join(" and ")}), identical pairs ${results.identicalPairs}`,
  );
  console.log(`Wrote ${file}${allModel ? "" : " (stand-in run: the /proof page does not show this file)"}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
