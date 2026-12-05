// Step 6. Check before the customer sees anything.
// First, rules in code that a line either passes or fails:
//   - it uses a step that was selected for this customer (so nothing the safety gate removed);
//   - its `because` is tied to a real answer (it contains that answer's words or times);
//   - it makes no banned claim and names no amount;
//   - its clock time falls inside this customer's day.
// Then the swap test, by a second, cheaper model: "would this line be equally true for a
// different customer?" A generic line is rewritten once; if it is still generic it is dropped.
// With no model key only the code rules run.
import { callJson, CHECKER_MODEL } from "@/lib/model/openrouter";
import { insideDay, parseTime } from "@/lib/time";
import type { AnswerKey, Candidate, CheckReport, Draft, GuideItem, Profile, Usage } from "@/lib/types";
import { evidenceFor, normalise, profileForWriter } from "./2-profile";
import { rewriteLines, standInItem } from "./5-write";

type Line = Omit<GuideItem, "id">;
export type Failure = { rule: string; detail: string };

const ANSWER_KEYS = new Set<AnswerKey>([
  "goal",
  "bad_day",
  "schedule",
  "obstacles",
  "tried",
  "caffeine",
  "diet",
  "why_bought",
]);

const BANNED_CLAIM =
  /\b(cure[sd]?|treat(s|ed|ing|ment|ments)?|diagnos\w*|heal(s|ed|ing)?|prevent(s|ed|ing|ion)?|disease\w*|disorder\w*|insomnia|clinically|guarantee\w*|miracle\w*|detox\w*|medicat\w*|prescri\w*|proven)\b/i;
const AMOUNT = /\b\d+(\.\d+)?\s?(mg|mcg|µg|iu|g|grams?|ml|capsules?|tablets?|pills?|scoops?|servings?|drops?)\b/i;

export function bannedClaim(text: string): string | null {
  const claim = BANNED_CLAIM.exec(text);
  if (claim) return claim[0];
  const amount = AMOUNT.exec(text);
  return amount ? amount[0] : null;
}

// The customer may use any word about themselves. A quotation is left out of the claim check
// only when it really is their sentence, so the writer cannot hide a claim inside quote marks.
function withoutTheirWords(because: string, p: Profile): string {
  const theirs = `${normalise(p.badDay)} | ${normalise(p.whyBought)}`;
  return because.replace(/"[^"]*"|“[^”]*”/g, (quoted) => {
    const inner = normalise(quoted);
    return inner && theirs.includes(inner) ? " " : quoted;
  });
}

export function becauseIsTied(line: Pick<Line, "because" | "answerKey">, p: Profile): boolean {
  if (!ANSWER_KEYS.has(line.answerKey)) return false;
  const said = normalise(line.because ?? "");
  if (!said) return false;
  return evidenceFor(p, line.answerKey).some((e) => {
    const needle = normalise(e);
    return needle.length > 0 && said.includes(needle);
  });
}

// The first rule a line breaks, or null when it passes all of them.
export function codeCheck(line: Line, p: Profile, allowedTipIds: Set<string>): Failure | null {
  if (!allowedTipIds.has(line.tipId)) {
    return { rule: "step_not_selected", detail: `"${line.tipId}" was not selected for this customer` };
  }
  if (!line.what?.trim() || !line.how?.trim()) {
    return { rule: "empty", detail: "missing what or how" };
  }
  if (!becauseIsTied(line, p)) {
    return { rule: "because_not_tied", detail: "the reason names none of this customer's answers" };
  }
  const claim = bannedClaim(`${line.what} ${line.how} ${withoutTheirWords(line.because, p)}`);
  if (claim) return { rule: "banned_claim", detail: `contains "${claim}"` };
  const t = parseTime(line.when ?? "");
  if (t === null || !insideDay(t, p.wake, p.bed)) {
    return { rule: "time_outside_day", detail: `"${line.when}" is outside this customer's day` };
  }
  return null;
}

type Verdict = { index: number; generic: boolean; invented: boolean; why: string };

async function swapTest(lines: { index: number; line: Line }[], p: Profile, candidates: Candidate[], usage: Usage) {
  const approved = new Map(candidates.map((c) => [c.tip.id, c.tip.how]));
  const out = await callJson<{ verdicts: Verdict[] }>({
    model: CHECKER_MODEL(),
    system: `You review lines of a personal 7-night plan before a customer sees it. For each line answer two questions.

generic: could this exact line (what, how and because together) be handed unchanged to a different customer, one with a different goal, different clock times and different answers, and still be equally true? If yes, it is generic. A line that names this customer's own times, quotes their words or points at a specific answer of theirs is not generic.

invented: does the line give advice, a fact, a number or a product that its approved step does not contain? Rephrasing and personal detail from the customer's answers are fine.

Give a short reason in "why" (under 15 words). Return one verdict per line, with the same index.`,
    user: JSON.stringify(
      {
        customer: profileForWriter(p),
        lines: lines.map(({ index, line }) => ({
          index,
          what: line.what,
          how: line.how,
          because: line.because,
          approved_step: approved.get(line.tipId) ?? "",
        })),
      },
      null,
      1,
    ),
    schemaName: "swap_test",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["verdicts"],
      properties: {
        verdicts: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["index", "generic", "invented", "why"],
            properties: {
              index: { type: "integer" },
              generic: { type: "boolean" },
              invented: { type: "boolean" },
              why: { type: "string" },
            },
          },
        },
      },
    },
    maxTokens: 3000,
    usage,
  });
  return new Map((out.verdicts ?? []).map((v) => [v.index, v]));
}

export type CheckInput = {
  draft: Draft;
  profile: Profile;
  candidates: Candidate[];
  useModel: boolean;
  usage: Usage;
  minPerDay?: number;
};

export async function checkDraft(input: CheckInput): Promise<{ lines: Line[]; report: CheckReport }> {
  const { draft, profile: p, candidates, useModel, usage } = input;
  const minPerDay = input.minPerDay ?? 3;
  const allowed = new Set(candidates.map((c) => c.tip.id));
  const report: CheckReport = {
    rejected: [],
    rewritten: 0,
    droppedGeneric: 0,
    backfilled: 0,
    swapTest: useModel ? "run" : "skipped (no model key)",
  };

  // Code rules.
  let kept: Line[] = [];
  for (const day of draft.days) {
    if (!Number.isInteger(day.day) || day.day < 1 || day.day > 7) continue;
    for (const item of day.items) {
      const line: Line = { ...item, day: day.day };
      const fail = codeCheck(line, p, allowed);
      if (fail) report.rejected.push({ tipId: line.tipId, day: line.day, ...fail });
      else kept.push(line);
    }
  }

  // Swap test, one rewrite, then drop.
  if (useModel && kept.length) {
    const indexed = kept.map((line, index) => ({ index, line }));
    const first = await swapTest(indexed, p, candidates, usage);
    const failing = indexed.filter(({ index }) => {
      const v = first.get(index);
      return v ? v.generic || v.invented : false;
    });

    if (failing.length) {
      const fixes = await rewriteLines(
        p,
        candidates,
        failing.map(({ index, line }) => ({
          index,
          tipId: line.tipId,
          what: line.what,
          how: line.how,
          because: line.because,
          problem: first.get(index)?.why ?? "generic",
        })),
        usage,
      );
      const retry: { index: number; line: Line }[] = [];
      const drop = new Set<number>();
      for (const { index, line } of failing) {
        const fix = fixes.get(index);
        const next: Line | null =
          fix && fix.tipId === line.tipId ? { ...line, ...fix, when: line.when, day: line.day } : null;
        if (next && !codeCheck(next, p, allowed)) retry.push({ index, line: next });
        else drop.add(index);
      }
      if (retry.length) {
        const second = await swapTest(retry, p, candidates, usage);
        for (const { index, line } of retry) {
          const v = second.get(index);
          if (v && (v.generic || v.invented)) drop.add(index);
          else {
            kept[index] = line;
            report.rewritten += 1;
          }
        }
      }
      report.droppedGeneric = drop.size;
      kept = kept.filter((_, i) => !drop.has(i));
    }
  }

  // A day must not come out thin: fill it from the library with lines that pass the same rules.
  const turns = new Map<string, number>();
  for (let d = 1; d <= 7; d++) {
    const todays = kept.filter((l) => l.day === d);
    const used = new Set(todays.map((l) => l.tipId));
    for (const c of candidates) {
      if (todays.length >= minPerDay) break;
      if (used.has(c.tip.id)) continue;
      const turn = turns.get(c.tip.id) ?? d - 1;
      turns.set(c.tip.id, turn + 1);
      const line: Line = { ...standInItem(c, p, turn), day: d };
      if (codeCheck(line, p, allowed)) continue;
      kept.push(line);
      todays.push(line);
      used.add(c.tip.id);
      report.backfilled += 1;
    }
  }

  return { lines: kept, report };
}
