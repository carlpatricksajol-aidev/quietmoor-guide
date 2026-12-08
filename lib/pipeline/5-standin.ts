// Step 5, the stand-in half. The stand-in writer assembles the plan from the approved list
// with fixed sentence patterns, so the app runs, and can be tested, with no model key.
// This file has no model client in it on purpose: the plan tuner on the landing page runs
// these same functions in the browser.
import { BRAND } from "@/lib/brand";
import { GOAL_LABEL, OBSTACLE_LABEL, WORK_LABEL } from "@/lib/quiz/questions";
import { to12, to24 } from "@/lib/time";
import type { Candidate, Draft, Obstacle, Profile, Reason } from "@/lib/types";
import { groupOf } from "./4-select";

export type DraftItem = Draft["days"][number]["items"][number];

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
