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
import { insideDay, parseTime, to12 } from "@/lib/time";
import type { AnswerKey, Candidate, CheckReport, Draft, GuideItem, Profile, Usage } from "@/lib/types";
import { evidenceFor, normalise, profileForWriter } from "./2-profile";
import { fillHow, rewriteLines, standInItem } from "./5-write";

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

// Every clock time and number a line states has to come from somewhere: the approved step,
// the clock time step 4 gave it, or the customer's own answers. This is checked here, in
// code, and not left to a model's judgement.
const NUMBER =
  /\b\d{1,2}:\d{2}(?:\s?[ap]m)?|\b\d+(?:\s?[ap]m)?\b|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\b/gi;

// "9:45 PM" and "9:45 pm" are the same thing; so are "Ten" and "ten".
export function numbersIn(text: string): string[] {
  return (text.match(NUMBER) ?? []).map((n) => n.toLowerCase().replace(/\s/g, ""));
}

export function unapprovedNumber(line: Pick<Line, "what" | "how" | "because">, sources: string[]): string | null {
  const allowed = new Set(sources.flatMap(numbersIn));
  // "at 9:45" is fine when "9:45 pm" is approved.
  const ok = (n: string) => allowed.has(n) || allowed.has(`${n}am`) || allowed.has(`${n}pm`);
  return numbersIn(`${line.what} ${line.how} ${line.because}`).find((n) => !ok(n)) ?? null;
}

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
export function codeCheck(
  line: Line,
  p: Profile,
  allowedTipIds: Set<string>,
  candidates: Candidate[] = [],
): Failure | null {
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
  const step = candidates.find((c) => c.tip.id === line.tipId);
  if (step) {
    const stray = unapprovedNumber(line, [
      step.tip.title,
      fillHow(step, p),
      to12(step.when),
      JSON.stringify(profileForWriter(p)),
    ]);
    if (stray) {
      return { rule: "number_not_approved", detail: `"${stray}" is in neither the approved step nor this customer's answers` };
    }
  }
  const t = parseTime(line.when ?? "");
  if (t === null || !insideDay(t, p.wake, p.bed)) {
    return { rule: "time_outside_day", detail: `"${line.when}" is outside this customer's day` };
  }
  return null;
}

type Verdict = { index: number; generic: boolean; invented: boolean; why: string };

async function swapTest(lines: { index: number; line: Line }[], p: Profile, candidates: Candidate[], usage: Usage) {
  // The checker sees what the writer saw: the step's text with this customer's times filled
  // in, and the clock time step 4 gave it. Without that it reads every time as made up.
  const approved = new Map(
    candidates.map((c) => [c.tip.id, { text: fillHow(c, p), clock_time: to12(c.when) }]),
  );
  const out = await callJson<{ verdicts: Verdict[] }>({
    model: CHECKER_MODEL(),
    system: `You review lines of a personal 7-night plan before a customer sees it. For each line answer two questions.

generic: could this exact line (what, how and because together) be handed unchanged to a different customer, one with a different goal, different clock times and different answers, and still be equally true? If yes, it is generic. A line that names this customer's own times, quotes their words or points at a specific answer of theirs is not generic.

invented: does the line add an instruction, a fact or a claim about why something works that is in neither its approved step nor this customer's answers? Clock times and numbers have already been checked by code, so never mark a line for a time or a number. These are also fine: rephrasing the approved text, the customer's own words, and saying a step is back from an earlier night. An instruction borrowed from a different step, or a new reason why a step helps, is invented.

Give a short reason in "why" (under 15 words). Return one verdict per line, with the same index.`,
    user: JSON.stringify(
      {
        customer: profileForWriter(p),
        lines: lines.map(({ index, line }) => ({
          index,
          what: line.what,
          how: line.how,
          because: line.because,
          approved_step: approved.get(line.tipId)?.text ?? "",
          clock_time: approved.get(line.tipId)?.clock_time ?? "",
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
    maxTokens: 8000,
    usage,
  });
  if (process.env.GUIDE_DEBUG) {
    for (const { index, line } of lines) {
      const v = (out.verdicts ?? []).find((x) => x.index === index);
      const mark = v?.generic ? "GENERIC" : v?.invented ? "INVENTED" : "ok";
      console.log(`[swap] ${mark.padEnd(8)} d${line.day} ${line.tipId}: ${line.what} | ${line.how} | because: ${line.because}${mark === "ok" ? "" : `
         why: ${v?.why}`}`);
    }
  }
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

  // Lines the checks threw out. Their step comes back below in its approved wording, so a
  // failed line costs the customer some personal detail but never a step of the plan.
  const lost: { day: number; tipId: string }[] = [];

  // Code rules.
  let kept: Line[] = [];
  for (const day of draft.days) {
    if (!Number.isInteger(day.day) || day.day < 1 || day.day > 7) continue;
    for (const item of day.items) {
      const line: Line = { ...item, day: day.day };
      const fail = codeCheck(line, p, allowed, candidates);
      if (fail) {
        report.rejected.push({ tipId: line.tipId, day: line.day, ...fail });
        lost.push({ day: line.day, tipId: line.tipId });
      } else kept.push(line);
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
        if (next && !codeCheck(next, p, allowed, candidates)) retry.push({ index, line: next });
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
      for (const i of drop) lost.push({ day: kept[i].day, tipId: kept[i].tipId });
      kept = kept.filter((_, i) => !drop.has(i));
    }
  }

  // Fill from the library, in the approved wording, with lines that pass the same code rules:
  // first the steps whose line was thrown out, then the product on any night that lacks it
  // (when the safety gate left it in), then anything a thin day still needs.
  const turns = new Map<string, number>();
  const has = (d: number, tipId: string) => kept.some((l) => l.day === d && l.tipId === tipId);
  const fill = (c: Candidate | undefined, d: number): boolean => {
    if (!c || has(d, c.tip.id)) return false;
    const turn = turns.get(c.tip.id) ?? d - 1;
    turns.set(c.tip.id, turn + 1);
    const line: Line = { ...standInItem(c, p, turn), day: d };
    if (codeCheck(line, p, allowed, candidates)) return false;
    kept.push(line);
    report.backfilled += 1;
    return true;
  };
  for (const { day, tipId } of lost) fill(candidates.find((c) => c.tip.id === tipId), day);
  const product = candidates.find((c) => c.tip.product);
  for (let d = 1; d <= 7; d++) {
    fill(product, d);
    for (const c of candidates) {
      if (kept.filter((l) => l.day === d).length >= minPerDay) break;
      fill(c, d);
    }
  }

  return { lines: kept, report };
}
