// Step 5. Write the 7-day plan.
// Two writers produce the same shape:
//   - the model writer (when OPENROUTER_API_KEY is set) personalises the selected tips;
//   - the stand-in writer assembles the plan from the library with fixed sentence patterns,
//     so the app runs, and can be tested, with no key.
// Either way every line carries what, when, how and because, and names the answer it came from.
import { BRAND } from "@/lib/brand";
import { callJson, WRITER_MODEL } from "@/lib/model/openrouter";
import { GOAL_LABEL, OBSTACLE_LABEL, WORK_LABEL } from "@/lib/quiz/questions";
import { to12, to24 } from "@/lib/time";
import type { AnswerKey, Candidate, Draft, Obstacle, Profile, Reason, Usage } from "@/lib/types";
import { profileForWriter } from "./2-profile";
import { groupOf } from "./4-select";

type DraftItem = Draft["days"][number]["items"][number];

export function fillHow(c: Candidate, p: Profile): string {
  return c.tip.how
    .replaceAll("{wake}", to12(p.wake))
    .replaceAll("{bed}", to12(p.bed))
    .replaceAll("{workEnd}", p.workEnd === null ? "the end of work" : to12(p.workEnd))
    .replaceAll("{when}", to12(c.when));
}

function becauseFrom(reason: Reason, p: Profile): string {
  switch (reason.answerKey) {
    case "obstacles":
      return `You picked ${reason.detail} as something that keeps you up`;
    case "caffeine":
      return `Your last caffeine is ${reason.detail}, and you want lights out at ${to12(p.bed)}`;
    case "goal":
      return `You want to ${reason.detail}`;
    case "why_bought":
      return `You bought ${BRAND.product} because, in your words, "${p.whyBought}"`;
    default: {
      const end = p.workEnd === null ? "" : `, and finish at ${to12(p.workEnd)}`;
      return reason.detail === WORK_LABEL[p.work]
        ? `You work ${reason.detail}${end}`
        : `You get up at ${to12(p.wake)} and want lights out at ${to12(p.bed)}`;
    }
  }
}

// The item the stand-in writer makes for one candidate. `turn` picks which of the tip's
// reasons to cite, so a step that comes back later in the week points at a different answer.
export function standInItem(c: Candidate, p: Profile, turn = 0): DraftItem {
  const reasons: Reason[] = c.tip.product
    ? [{ answerKey: "why_bought", detail: p.whyBought }, ...c.reasons]
    : c.reasons;
  const reason = reasons[turn % reasons.length];
  return {
    tipId: c.tip.id,
    what: c.tip.title,
    when: to24(c.when),
    how: fillHow(c, p),
    because: becauseFrom(reason, p),
    answerKey: reason.answerKey,
  };
}

// The name the stand-in writer gives a night: what that night's first step is there to deal with.
const OBSTACLE_FOCUS: Record<Obstacle, string> = {
  racing_thoughts: "Quiet the thoughts",
  phone: "Phone out of the bed",
  late_caffeine: "Earlier caffeine",
  noise_light: "A darker, quieter room",
  late_meals: "Earlier meals",
  work_stress: "Leave work at work",
  family: "Share the night",
  irregular_hours: "A steadier clock",
};

function focusFor(c: Candidate | undefined, p: Profile): string {
  const reason = c?.reasons[0];
  if (!reason) return "Your evening";
  if (reason.answerKey === "obstacles") {
    const hit = (Object.keys(OBSTACLE_LABEL) as Obstacle[]).find((o) => OBSTACLE_LABEL[o] === reason.detail);
    if (hit) return OBSTACLE_FOCUS[hit];
  }
  if (reason.answerKey === "caffeine") return OBSTACLE_FOCUS.late_caffeine;
  if (reason.answerKey === "goal") return GOAL_LABEL[p.goal].charAt(0).toUpperCase() + GOAL_LABEL[p.goal].slice(1);
  return "Your clock";
}

export function standInDraft(p: Profile, candidates: Candidate[]): Draft {
  const product = candidates.find((c) => c.tip.product) ?? null;
  const rest = candidates.filter((c) => !c.tip.product);
  const byGroup = {
    day: rest.filter((c) => groupOf(c.tip.slot) === "day"),
    evening: rest.filter((c) => groupOf(c.tip.slot) === "evening"),
    night: rest.filter((c) => groupOf(c.tip.slot) === "night"),
  };
  const seen = new Map<string, number>();
  const make = (c: Candidate): DraftItem => {
    const turn = seen.get(c.tip.id) ?? 0;
    seen.set(c.tip.id, turn + 1);
    return standInItem(c, p, turn);
  };

  const days: Draft["days"] = [];
  for (let d = 1; d <= 7; d++) {
    const todays: Candidate[] = [];
    for (const g of ["day", "evening", "night"] as const) {
      const list = byGroup[g];
      if (list.length) todays.push(list[(d - 1) % list.length]);
    }
    if (product) todays.push(product);
    days.push({
      day: d,
      focus: focusFor(todays[0], p),
      items: todays.map(make),
    });
  }

  const quote = /[.!?]$/.test(p.badDay) ? p.badDay : `${p.badDay}.`;
  return {
    title: `${p.firstName}'s 7-night plan to ${GOAL_LABEL[p.goal]}`,
    intro: `${p.firstName}, you told us a bad night looks like this: "${quote}" Every step below comes from one of your answers, and every time is set for a day that starts at ${to12(p.wake)} and ends at ${to12(p.bed)}.`,
    days,
  };
}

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
