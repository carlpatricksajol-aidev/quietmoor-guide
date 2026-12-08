// Step 9. Recommend. Plain code, no model.
// From the range in lib/products.ts, pick at most three products for this customer and say why.
// A product is only recommended when there is a real basis for it:
//   - one of its steps is in THIS customer's plan (counts most), or
//   - one of their answers points to it.
// Every reason is built here from the customer's own answer, in the same sentence patterns
// as the stand-in writer, and has to name that answer (the same test step 6 applies to a
// plan line). The safety rule is the same as step 3: after any safety yes, nothing you eat
// or drink is recommended, and the page says which products were left out.
// The result is worked out when the page is shown, from the stored guide. Same guide in,
// same recommendations out. This file is client-safe: the landing page runs it too.
import { BRAND } from "@/lib/brand";
import { TIP_BY_ID } from "@/lib/library/tips";
import { PLAN_BY_ID, type Plan } from "@/lib/plans";
import { PRODUCTS, listNames, type Product } from "@/lib/products";
import { CAFFEINE_LABEL, GOAL_LABEL, OBSTACLE_LABEL, WORK_LABEL } from "@/lib/quiz/questions";
import { parseTime, sinceWake, to12 } from "@/lib/time";
import type { AnswerKey, GuideItem, Profile } from "@/lib/types";
import { evidenceFor, normalise } from "./2-profile";

export const MAX_RECOMMENDED = 3;

// The lines of the plan this step reads: which approved step, which night, what time.
export type PlanLine = Pick<GuideItem, "tipId" | "day" | "when"> & Partial<Pick<GuideItem, "id" | "what">>;

export type ProductReason = { answerKey: AnswerKey; text: string };

// One place in the plan a product is used.
export type ProductUse = {
  itemId: string | null;
  tipId: string;
  day: number;
  time: string; // "9:45 pm", or "In the night" for a step with no clock time of its own
  what: string; // the approved step's own title
};

export type Recommendation = {
  product: Product;
  lead: boolean;
  reason: ProductReason;
  uses: ProductUse[];
};

// The subscription plan that fits, or none after a safety yes (a plan is a drink delivery).
export type PlanAdvice =
  | {
      kind: "plan";
      plan: Plan;
      reason: ProductReason;
      // Recommended things that are not drinks and not already in this plan's first box.
      extras: Product[];
    }
  | {
      kind: "none";
      message: string;
      // The recommended things that are not drinks: they can still be bought on their own.
      standalone: Product[];
    };

export const NO_PLAN_MESSAGE = "You can still add the things that are not drinks on their own.";

export type Recommendations = {
  picks: Recommendation[];
  // Set when a safety answer took products out: the sentence the page shows.
  note: string | null;
  plan: PlanAdvice;
};

// Same test as step 6's becauseIsTied, kept here so this file never pulls in the model client.
function tied(reason: ProductReason, p: Profile): boolean {
  const said = normalise(reason.text);
  return evidenceFor(p, reason.answerKey).some((e) => {
    const needle = normalise(e);
    return needle.length > 0 && said.includes(needle);
  });
}

const obstacleReason = (label: string): ProductReason => ({
  answerKey: "obstacles",
  text: `You picked ${label} as something that keeps you up`,
});

// How much an answer counts: something they said keeps them up counts more than a time of
// day, and that more than their goal.
type Match = { reason: ProductReason; weight: number };

// The answers of theirs that point at this product (or at one approved step), in a fixed order.
function answerMatches(
  on: { obstacles?: Profile["obstacles"]; caffeine?: Profile["caffeine"][]; work?: Profile["work"][]; goals?: Profile["goal"][] },
  p: Profile,
): Match[] {
  const out: Match[] = [];
  for (const o of on.obstacles ?? []) {
    if (p.obstacles.includes(o)) out.push({ reason: obstacleReason(OBSTACLE_LABEL[o]), weight: 6 });
  }
  if (on.caffeine?.includes(p.caffeine)) {
    out.push({
      reason: { answerKey: "caffeine", text: `Your last caffeine is ${CAFFEINE_LABEL[p.caffeine]}` },
      weight: 4,
    });
  }
  if (on.work?.includes(p.work)) {
    out.push({ reason: { answerKey: "schedule", text: `You work ${WORK_LABEL[p.work]}` }, weight: 4 });
  }
  if (on.goals?.includes(p.goal)) {
    out.push({ reason: { answerKey: "goal", text: `You want to ${GOAL_LABEL[p.goal]}` }, weight: 2 });
  }
  return out.filter((m) => tied(m.reason, p));
}

function usesOf(product: Product, lines: PlanLine[], p: Profile): ProductUse[] {
  return lines
    .filter((l) => product.tips.includes(l.tipId))
    .map((l) => {
      const tip = TIP_BY_ID.get(l.tipId);
      const when = parseTime(l.when) ?? 0;
      return {
        use: {
          itemId: l.id ?? null,
          tipId: l.tipId,
          day: l.day,
          time: tip?.slot === "night" ? "In the night" : to12(when),
          what: tip?.title ?? l.what ?? l.tipId,
        },
        along: sinceWake(when, p.wake),
      };
    })
    .sort((a, b) => a.use.day - b.use.day || a.along - b.along)
    .map((x) => x.use);
}

type Scored = { product: Product; score: number; reason: ProductReason | null; uses: ProductUse[] };

function score(product: Product, lines: PlanLine[], p: Profile): Scored {
  const uses = usesOf(product, lines, p);
  const steps = new Set(uses.map((u) => u.tipId)).size;
  const own = answerMatches(product, p);

  // The product they bought: its reason is their own sentence about why.
  if (product.id === "evening-blend") {
    const quote: ProductReason = {
      answerKey: "why_bought",
      text: `You bought ${BRAND.product} because, in your words, "${p.whyBought}"`,
    };
    const clock: ProductReason = {
      answerKey: "schedule",
      text: `You get up at ${to12(p.wake)} and want lights out at ${to12(p.bed)}`,
    };
    return { product, score: steps ? 100 : 0, reason: tied(quote, p) ? quote : clock, uses };
  }

  // A step of theirs in this plan counts most; a matching answer next.
  const total = (steps ? 10 + Math.min(steps - 1, 3) : 0) + own.reduce((sum, m) => sum + m.weight, 0);
  // With no answer of the product's own, the reason is the answer its first plan step was chosen for.
  const first = uses[0] ? TIP_BY_ID.get(uses[0].tipId) : undefined;
  const reason = own[0]?.reason ?? (first ? answerMatches(first, p)[0]?.reason : undefined) ?? null;
  return { product, score: reason ? total : 0, reason, uses };
}

export function recommend(profile: Profile, lines: PlanLine[]): Recommendations {
  const flagged = profile.flags.length > 0;
  const scored = PRODUCTS.map((product) => score(product, lines, profile));

  // What the safety answers take out. They bought Evening Blend, so it is always named.
  const leftOut = flagged
    ? scored.filter((s) => s.product.ingestible && (s.score > 0 || s.product.id === "evening-blend"))
    : [];
  const names = leftOut.map((s) => s.product.name);
  const note = names.length
    ? `${listNames(names)} ${names.length > 1 ? "are" : "is"} left out until you have talked to your doctor.`
    : null;

  // Everything with a real basis, best first. The plan below reads all of it; the page shows three.
  const fits = scored
    .map((s, order) => ({ ...s, order }))
    .filter((s) => s.score > 0 && s.reason && !(flagged && s.product.ingestible))
    .sort((a, b) => b.score - a.score || a.order - b.order);

  const picks = fits.slice(0, MAX_RECOMMENDED).map((s, i) => ({
    product: s.product,
    lead: i === 0,
    reason: s.reason!,
    uses: s.uses,
  }));

  return { picks, note, plan: advisePlan(profile, fits, picks) };
}

// Which of the three plans fits. A plan is a monthly delivery of a drink mix, so after a
// safety yes there is none: the same rule as the products.
function advisePlan(
  p: Profile,
  fits: { product: Product; reason: ProductReason | null }[],
  picks: Recommendation[],
): PlanAdvice {
  const notDrinks = picks.filter((r) => !r.product.ingestible).map((r) => r.product);
  if (p.flags.length > 0) return { kind: "none", message: NO_PLAN_MESSAGE, standalone: notDrinks };

  const day = fits.find((f) => f.product.id === "day-blend");
  const others = fits.filter((f) => !f.product.ingestible).map((f) => f.product);

  let plan = PLAN_BY_ID.get("evening")!;
  let reason: ProductReason = {
    answerKey: "schedule",
    text: `You want lights out at ${to12(p.bed)}, and Evening Blend is the one step you take every night`,
  };
  if (day?.reason && others.length >= 2) {
    plan = PLAN_BY_ID.get("whole-routine")!;
    reason = {
      answerKey: day.reason.answerKey,
      text: `${day.reason.text}, and ${listNames(others.map((o) => o.name))} fit your answers too`,
    };
  } else if (day?.reason) {
    plan = PLAN_BY_ID.get("day-evening")!;
    reason = { answerKey: day.reason.answerKey, text: `${day.reason.text}, so your plan includes a daytime swap` };
  }
  return { kind: "plan", plan, reason, extras: notDrinks.filter((x) => !plan.firstBox.includes(x.id)) };
}

// ---- Words for "where it is in your plan" ----

const nightsText = (days: number[]): string =>
  days.length === 1 ? `Night ${days[0]}` : `Nights ${listNames(days.map(String))}`;

export type UseGroup = { tipId: string; what: string; where: string };

// The uses of one product, one row per approved step:
// "Every night at 9:45 pm", "Nights 1 and 6 at 8:30 pm", "Night 2, in the night".
export function whereInPlan(uses: ProductUse[], nights = 7): UseGroup[] {
  const groups = new Map<string, ProductUse[]>();
  for (const u of uses) groups.set(u.tipId, [...(groups.get(u.tipId) ?? []), u]);
  return [...groups.values()].map((list) => {
    const days = [...new Set(list.map((u) => u.day))].sort((a, b) => a - b);
    const time = list[0].time;
    const clock = time !== "In the night";
    const when = days.length >= nights ? "Every night" : nightsText(days);
    return {
      tipId: list[0].tipId,
      what: list[0].what,
      where: clock ? `${when} at ${time}` : `${when}, in the night`,
    };
  });
}

// For the nights list: which approved steps go with which recommended product.
export function goesWith(recs: Recommendations): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of recs.picks) {
    for (const tipId of r.product.tips) {
      // The product's own step already names it.
      if (!TIP_BY_ID.get(tipId)?.product && !(tipId in out)) out[tipId] = r.product.name;
    }
  }
  return out;
}
