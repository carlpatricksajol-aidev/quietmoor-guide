// Small pure helpers for two screens:
//   - the quiz's "Your plan so far" card, which fills in from the answers as they are given;
//   - the result page's three summary tiles and its shortened lines.
// Nothing here decides anything about the plan: it only says back what was answered or
// what the pipeline already worked out.
import type { DayView } from "@/lib/pipeline/7-render";
import type { Recommendations } from "@/lib/pipeline/9-recommend";
import { perMonth } from "@/lib/products";
import { CAFFEINE_LABEL, GOAL_LABEL, OBSTACLE_LABEL, STEPS, TRIED_LABEL } from "@/lib/quiz/questions";
import { parseTime, to12 } from "@/lib/time";

// The quiz form as the browser holds it (strings from inputs, null for an unanswered yes/no).
export type QuizDraft = {
  first_name: string;
  goal: string;
  bad_day: string;
  wake_time: string;
  bed_time: string;
  work: string;
  work_end: string;
  obstacles: string[];
  tried: string[];
  caffeine: string;
  diet: string[];
  why_bought: string;
  pregnant: boolean | null;
  medication: boolean | null;
  condition: boolean | null;
};

export type SoFarRow = {
  key: string; // the quiz screen it comes from
  label: string;
  kind: "text" | "chips" | "times" | "words";
  values: string[];
  filled: boolean;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const labelOf = (map: Record<string, string>, k: string) => cap(map[k] ?? k);

// A sentence cut at a word, with "..." when something was left off.
export function trimWords(text: string, max = 60): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.5 ? cut.slice(0, at) : cut.slice(0, max)).replace(/[,;:.!?]+$/, "")}...`;
}

function clock(hhmm: string): string {
  const t = parseTime(hhmm);
  return t === null ? "" : to12(t);
}

const safetyDone = (f: QuizDraft) => f.pregnant !== null && f.medication !== null && f.condition !== null;

// The card's rows, in the order of the quiz. `at` is the screen the customer is on: the day's
// times have a starting value, so that row only counts once they have moved past it or picked
// their work; the same for the "pick all that apply" screen that may be left empty.
export function planSoFar(f: QuizDraft, at: number): SoFarRow[] {
  const past = (key: string) => at > STEPS.findIndex((s) => s.key === key);
  const name = f.first_name.trim();
  const rows: SoFarRow[] = [
    { key: "first_name", label: "For", kind: "text", values: name ? [name] : [], filled: Boolean(name) },
    {
      key: "goal",
      label: "Goal",
      kind: "chips",
      values: f.goal ? [labelOf(GOAL_LABEL, f.goal)] : [],
      filled: Boolean(f.goal),
    },
  ];
  if (f.bad_day.trim()) {
    rows.push({ key: "bad_day", label: "In your words", kind: "words", values: [trimWords(f.bad_day)], filled: true });
  }
  const dayFilled = Boolean(f.work) || past("schedule");
  rows.push({
    key: "schedule",
    label: "Your day",
    kind: "times",
    values: dayFilled ? [`Up ${clock(f.wake_time)}`, `Lights out ${clock(f.bed_time)}`] : [],
    filled: dayFilled,
  });
  rows.push({
    key: "obstacles",
    label: "Keeps you up",
    kind: "chips",
    values: f.obstacles.map((o) => labelOf(OBSTACLE_LABEL, o)),
    filled: f.obstacles.length > 0,
  });
  const triedFilled = f.tried.length > 0 || past("tried");
  rows.push({
    key: "tried",
    label: "Tried",
    kind: "chips",
    values: f.tried.length ? f.tried.map((t) => labelOf(TRIED_LABEL, t)) : triedFilled ? ["Nothing picked"] : [],
    filled: triedFilled,
  });
  rows.push({
    key: "caffeine",
    label: "Caffeine",
    kind: "chips",
    values: f.caffeine ? [labelOf(CAFFEINE_LABEL, f.caffeine)] : [],
    filled: Boolean(f.caffeine),
  });
  if (f.why_bought.trim()) {
    rows.push({
      key: "why_bought",
      label: "In your words",
      kind: "words",
      values: [trimWords(f.why_bought)],
      filled: true,
    });
  }
  const anyYes = f.pregnant === true || f.medication === true || f.condition === true;
  rows.push({
    key: "safety",
    label: "Safety",
    kind: "text",
    // Says how the plan will treat them, never the medical detail itself.
    values: safetyDone(f) ? [anyYes ? "We will be careful" : "All clear"] : [],
    filled: safetyDone(f),
  });
  return rows;
}

// How many of the ten screens have an answer.
export function answeredCount(f: QuizDraft, at: number): number {
  const past = (key: string) => at > STEPS.findIndex((s) => s.key === key);
  const done: boolean[] = [
    Boolean(f.first_name.trim()),
    Boolean(f.goal),
    Boolean(f.bad_day.trim()),
    Boolean(f.work) || past("schedule"),
    f.obstacles.length > 0,
    f.tried.length > 0 || past("tried"),
    Boolean(f.caffeine),
    f.diet.length > 0 || past("diet"),
    Boolean(f.why_bought.trim()),
    safetyDone(f),
  ];
  return done.filter(Boolean).length;
}

// ---- The result page ----

// The first sentence of a longer text (the plan's intro, a step's how).
export function firstSentence(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  // A full stop, question mark or exclamation mark that ends a sentence, with a closing quote if any.
  const m = /^(.*?[.!?]["”']?)(\s|$)/.exec(clean);
  return (m ? m[1] : clean).trim();
}

export function restAfterFirstSentence(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  return clean.slice(firstSentence(clean).length).trim();
}

export type ResultTile = { key: "tonight" | "match" | "plan"; title: string; text: string };

export const isClock = (time: string) => /^\d{1,2}:\d{2}\s*(am|pm)$/i.test(time);

// The three tiles under the heading: tonight, the match, the plan. Built only from what the
// page already shows further down.
export function resultTiles(tonight: Pick<DayView, "lines"> | null, recs: Recommendations): ResultTile[] {
  const tiles: ResultTile[] = [];
  if (tonight) {
    const n = tonight.lines.length;
    const first = tonight.lines.find((l) => isClock(l.time));
    tiles.push({
      key: "tonight",
      title: "Tonight",
      text: `${n} ${n === 1 ? "step" : "steps"}${first ? `, first at ${first.time}` : ""}`,
    });
  } else {
    tiles.push({ key: "tonight", title: "Tonight", text: "Every step is done" });
  }
  if (recs.picks.length) {
    const [lead, ...more] = recs.picks;
    tiles.push({
      key: "match",
      title: "Your match",
      text: more.length ? `${lead.product.name} + ${more.length} more` : lead.product.name,
    });
  }
  tiles.push({
    key: "plan",
    title: "Your plan",
    text:
      recs.plan.kind === "plan"
        ? `${recs.plan.plan.name}, ${perMonth(recs.plan.plan.monthlyPrice)}`
        : "No drink plan for now",
  });
  return tiles;
}
