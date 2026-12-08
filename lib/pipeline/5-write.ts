// Step 5. Write the 7-day plan.
// Two writers produce the same shape:
//   - the model writer (when OPENROUTER_API_KEY is set) personalises the selected tips;
//   - the stand-in writer assembles the plan from the library with fixed sentence patterns,
//     so the app runs, and can be tested, with no key.
// Either way every line carries what, when, how and because, and names the answer it came from.
import { BRAND } from "@/lib/brand";
import { callJson, WRITER_MODEL } from "@/lib/model/openrouter";
import { to12, to24 } from "@/lib/time";
import type { AnswerKey, Candidate, Draft, Profile, Usage } from "@/lib/types";
import { profileForWriter } from "./2-profile";
import { fillHow, type DraftItem } from "./5-standin";

// The stand-in writer lives in 5-standin.ts (no model client there, so it can run in the
// browser). It is re-exported here so step 5 still reads as one step.
export { fillHow, standInDraft, standInItem } from "./5-standin";

// ---- Model writer -------------------------------------------------------------------------

const ANSWER_KEYS: AnswerKey[] = [
  "goal",
  "bad_day",
  "schedule",
  "obstacles",
  "tried",
  "caffeine",
  "diet",
  "why_bought",
];

const ITEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["tipId", "what", "how", "because", "answerKey"],
  properties: {
    tipId: { type: "string" },
    what: { type: "string" },
    how: { type: "string" },
    because: { type: "string" },
    answerKey: { type: "string", enum: ANSWER_KEYS },
  },
};

const DRAFT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "intro", "days"],
  properties: {
    title: { type: "string" },
    intro: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "focus", "items"],
        properties: {
          day: { type: "integer" },
          focus: { type: "string" },
          items: { type: "array", items: ITEM_SCHEMA },
        },
      },
    },
  },
};

const WRITER_SYSTEM = `You write a personal 7-night plan for one customer of ${BRAND.name}, a made-up wellness brand that sells ${BRAND.product}, ${BRAND.productLine}.

The customer answered a quiz. You get their answers and a short list of approved steps that were already chosen for them, each with the clock time it falls on in their day. Your job is to turn those into a week this one person would recognise as theirs.

How to write it:
- Use only the approved steps you are given. Each item names the step it comes from in tipId. Never add advice, facts, products or reasons why a step works that are not in that step. You may rephrase a step so it fits this person, and you should.
- Every clock time and number in a line must come from the approved step, its clock_time or the customer's answers. A line with any other number is thrown away by a check in code.
- Plan 7 days, 3 or 4 items a day (3 on day 1). A short plan gets done; a long one does not.
- A step may return on later nights. When it does you may shorten it and say it is back, but add no new instruction to it. Make that night different through which of their answers the "because" points at.
- If ${BRAND.product} is in the approved steps, include it every evening. If it is not in the list, never mention it.
- "what" is a short instruction (under 10 words). "how" is one or two plain sentences that say exactly what to do. Mention the given clock time in 12-hour form where it helps.
- "because" says which of their answers this comes from, and answerKey names that answer. Use their own words in quotation marks when the answer was free text (bad_day, why_bought). For the other answers, use the wording of the answer exactly as it appears in the profile, so they can see where it came from.
- A line that would read just as well for a different customer is a failure. Their times, their words, their reasons.
- "focus" is 2 to 4 words naming the day. "intro" is 2 or 3 sentences to the customer by first name, and it quotes how they described a bad night.
- This is not medical advice and must not sound like it: no claims that anything cures, treats, prevents or heals, no conditions or diagnoses, no amounts or doses. For the product, say only "as the label says".
- Plain words, second person, sentence case, no exclamation marks, no emoji.`;

type ModelDraft = {
  title: string;
  intro: string;
  days: { day: number; focus: string; items: Omit<DraftItem, "when">[] }[];
};

function stepsForWriter(candidates: Candidate[], p: Profile) {
  return candidates.map((c) => ({
    tipId: c.tip.id,
    step: c.tip.title,
    approved_text: fillHow(c, p),
    clock_time: to12(c.when),
    chosen_because: c.reasons.map((r) => `${r.answerKey}: ${r.detail}`),
  }));
}

export async function modelDraft(p: Profile, candidates: Candidate[], usage: Usage): Promise<Draft> {
  const out = await callJson<ModelDraft>({
    model: WRITER_MODEL(),
    system: WRITER_SYSTEM,
    user: JSON.stringify(
      { customer: profileForWriter(p), approved_steps: stepsForWriter(candidates, p) },
      null,
      1,
    ),
    schemaName: "seven_night_plan",
    schema: DRAFT_SCHEMA,
    maxTokens: 8000,
    usage,
  });
  return withTimes(out, candidates);
}

// The clock time is never the model's to choose: it is set here from step 4.
function withTimes(d: ModelDraft, candidates: Candidate[]): Draft {
  const when = new Map(candidates.map((c) => [c.tip.id, to24(c.when)]));
  return {
    title: String(d.title ?? ""),
    intro: String(d.intro ?? ""),
    days: (d.days ?? []).map((day) => ({
      day: Number(day.day),
      focus: String(day.focus ?? ""),
      items: (day.items ?? []).map((it) => ({ ...it, when: when.get(it.tipId) ?? "" })),
    })),
  };
}

// One more try for lines the swap test called generic. Returns the rewritten lines by index.
export async function rewriteLines(
  p: Profile,
  candidates: Candidate[],
  lines: { index: number; tipId: string; what: string; how: string; because: string; problem: string }[],
  usage: Usage,
): Promise<Map<number, Omit<DraftItem, "when">>> {
  const out = await callJson<{ lines: ({ index: number } & Omit<DraftItem, "when">)[] }>({
    model: WRITER_MODEL(),
    system: `${WRITER_SYSTEM}

You are fixing single lines of a plan you already wrote. A reviewer said each line below could be handed unchanged to a different customer, or adds something the approved step does not say. Rewrite each one so it could only belong to this customer and says nothing beyond its approved step. Keep the same tipId and index.`,
    user: JSON.stringify(
      {
        customer: profileForWriter(p),
        approved_steps: stepsForWriter(
          candidates.filter((c) => lines.some((l) => l.tipId === c.tip.id)),
          p,
        ),
        lines_to_fix: lines,
      },
      null,
      1,
    ),
    schemaName: "rewritten_lines",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["lines"],
      properties: {
        lines: {
          type: "array",
          items: {
            ...ITEM_SCHEMA,
            required: ["index", ...ITEM_SCHEMA.required],
            properties: { index: { type: "integer" }, ...ITEM_SCHEMA.properties },
          },
        },
      },
    },
    maxTokens: 6000,
    usage,
  });
  return new Map((out.lines ?? []).map(({ index, ...rest }) => [index, rest]));
}
