// What the landing page shows as worked examples. All of it is computed by the real code
// (steps 2 to 5 with the stand-in writer, then step 9) for made-up test customers: no
// model, no storage, nothing typed by hand. The page calls these when it is built.
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { TIP_BY_ID, TIPS } from "@/lib/library/tips";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-standin";
import { recommend, type Recommendations } from "@/lib/pipeline/9-recommend";
import { firstBoxPrice, PLANS, type PlanId } from "@/lib/plans";
import { perMonth, PRODUCTS, usd, type Product, type ProductId } from "@/lib/products";
import { CAFFEINE_LABEL, GOAL_LABEL, OBSTACLE_LABEL, WORK_LABEL } from "@/lib/quiz/questions";
import { parseTime, sinceWake, to12 } from "@/lib/time";
import type { Goal, Obstacle, RawAnswers, Slot, WorkPattern } from "@/lib/types";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "a", "a or b", "a, b or c".
const either = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

export type RowKind = Slot | "product";

// The whole stand-in plan for one set of answers, and what step 9 makes of it.
export function standInPlan(answers: RawAnswers) {
  const profile = buildProfile(answers); // step 2
  const candidates = selectCandidates(profile, safetyGate(profile, TIPS).allowed); // steps 3 and 4
  const draft = standInDraft(profile, candidates); // step 5, stand-in writer
  const lines = draft.days.flatMap((d) => d.items.map((i) => ({ tipId: i.tipId, day: d.day, when: i.when })));
  const recs: Recommendations = recommend(profile, lines); // step 9
  return { profile, draft, recs };
}

// ---- "See what you get": four made-up customers, one per kind of evening ----

// Which test customer stands for which problem. The tab is one of their own answers.
type Pick =
  | { name: string; obstacle: Obstacle }
  | { name: string; work: WorkPattern }
  | { name: string; goal: Goal };

export const SHOWCASE: Pick[] = [
  { name: "Maya", obstacle: "work_stress" },
  { name: "Jordan", obstacle: "phone" },
  { name: "Marcus", work: "night_shift" },
  { name: "Daniel", goal: "stay_asleep" },
];

export type ShowSlide = {
  key: string;
  topic: Obstacle | WorkPattern | Goal; // the answer behind the tab, for its icon
  tab: string; // their own answer, as the quiz words it
  name: string;
  quote: string; // how they described a bad night
  rows: { tipId: string; kind: RowKind; time: string; what: string }[]; // night 1, in clock order
  total: number; // steps in the whole week, for the "1 of 27" ring
  picks: { id: ProductId; name: string }[];
  plan: { id: PlanId; name: string; price: string } | null;
  note: string | null; // set when a safety answer left products out
};

function tabFor(pick: Pick, a: RawAnswers): string {
  if ("obstacle" in pick) {
    if (!a.obstacles.includes(pick.obstacle)) throw new Error(`${pick.name} did not pick ${pick.obstacle}`);
    return cap(OBSTACLE_LABEL[pick.obstacle]);
  }
  if ("work" in pick) {
    if (a.work !== pick.work) throw new Error(`${pick.name} does not work ${pick.work}`);
    return cap(WORK_LABEL[pick.work]);
  }
  if (a.goal !== pick.goal) throw new Error(`${pick.name} does not want ${pick.goal}`);
  return cap(GOAL_LABEL[pick.goal]);
}

// "$69 / month", or "$129 first box, then $69 / month".
export function planPrice(id: PlanId): string {
  const plan = PLANS.find((p) => p.id === id)!;
  return plan.firstBoxPrice !== undefined
    ? `${usd(firstBoxPrice(plan))} first box, then ${perMonth(plan.monthlyPrice)}`
    : perMonth(plan.monthlyPrice);
}

export function showcaseSlides(): ShowSlide[] {
  return SHOWCASE.map((pick) => {
    const answers = TEST_CUSTOMERS.find((c) => c.first_name === pick.name);
    if (!answers) throw new Error(`no test customer called ${pick.name}`);
    const { profile, draft, recs } = standInPlan(answers);
    const rows = draft.days[0].items
      .map((item) => {
        const when = parseTime(item.when) ?? 0;
        const tip = TIP_BY_ID.get(item.tipId);
        const kind: RowKind = tip?.product ? "product" : (tip?.slot ?? "evening");
        return {
          tipId: item.tipId,
          kind,
          when,
          time: tip?.slot === "night" ? "In the night" : to12(when),
          what: item.what,
        };
      })
      .sort((a, b) => sinceWake(a.when, profile.wake) - sinceWake(b.when, profile.wake))
      .map((row) => ({ tipId: row.tipId, kind: row.kind, time: row.time, what: row.what }));
    return {
      key: pick.name.toLowerCase(),
      topic: "obstacle" in pick ? pick.obstacle : "work" in pick ? pick.work : pick.goal,
      tab: tabFor(pick, answers),
      name: profile.firstName,
      quote: answers.bad_day,
      rows,
      total: draft.days.reduce((n, d) => n + d.items.length, 0),
      picks: recs.picks.map((r) => ({ id: r.product.id, name: r.product.name })),
      plan:
        recs.plan.kind === "plan"
          ? { id: recs.plan.plan.id, name: recs.plan.plan.name, price: planPrice(recs.plan.plan.id) }
          : null,
      note: recs.note,
    };
  });
}

// ---- Which plan the rules pick most often, over the 20 test customers ----

export type PlanCount = { counts: Record<PlanId, number>; none: number; top: PlanId | null };

export function planCount(): PlanCount {
  const counts: Record<PlanId, number> = { evening: 0, "day-evening": 0, "whole-routine": 0 };
  let none = 0;
  for (const answers of TEST_CUSTOMERS) {
    const advice = standInPlan(answers).recs.plan;
    if (advice.kind === "plan") counts[advice.plan.id] += 1;
    else none += 1;
  }
  const best = Math.max(...Object.values(counts));
  const leaders = (Object.keys(counts) as PlanId[]).filter((id) => counts[id] === best);
  // A tie means no plan is "picked most": the page then pushes none of them forward.
  return { counts, none, top: best > 0 && leaders.length === 1 ? leaders[0] : null };
}

// ---- "Whatever keeps you up": one approved step for each thing that keeps people up ----

// The step shown for each answer. Each one lists that answer in the library, so the pairing
// is the library's own; the line on the card is the step's own title.
const STEP_FOR: [Obstacle, string][] = [
  ["racing_thoughts", "worry-list"],
  ["phone", "screens-off"],
  ["late_caffeine", "decaf-swap"],
  ["noise_light", "mask-earplugs"],
  ["work_stress", "work-shutdown"],
  ["irregular_hours", "wake-same-time"],
];

export type Problem = { obstacle: Obstacle; title: string; step: string; tipId: string };

export function problems(): Problem[] {
  return STEP_FOR.map(([obstacle, tipId]) => {
    const tip = TIP_BY_ID.get(tipId);
    if (!tip) throw new Error(`no approved step ${tipId}`);
    if (!tip.obstacles?.includes(obstacle)) throw new Error(`${tipId} is not a step for ${obstacle}`);
    return { obstacle, title: cap(OBSTACLE_LABEL[obstacle]), step: tip.title, tipId };
  });
}

// ---- The range, one product per slide ----

export type RangeSlide = {
  id: ProductId;
  name: string;
  line: string;
  chips: string[]; // facts from the catalogue
  steps: string[]; // the approved steps it goes with (their titles), at most two
  pickedWhen: string; // the answers that point to it, from the rules
  once: string; // "$48 once"
  onPlan: string | null; // "$39 / month on a plan"
};

// The answers that point to a product, read from the same lists step 9 scores with.
function pickedWhen(p: Product): string {
  if (p.id === "evening-blend") return "it is in every plan, unless a safety answer says to ask your doctor first";
  const parts: string[] = [];
  if (p.obstacles?.length) parts.push(`you pick ${either(p.obstacles.map((o) => OBSTACLE_LABEL[o]))}`);
  if (p.caffeine?.length) parts.push(`your last caffeine is ${either(p.caffeine.map((c) => CAFFEINE_LABEL[c]))}`);
  if (p.work?.length) parts.push(`you work ${either(p.work.map((w) => WORK_LABEL[w]))}`);
  return parts.join(", or ");
}

export function rangeSlides(): RangeSlide[] {
  return PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    line: p.line,
    chips: [
      p.size,
      ...(p.kind.startsWith("Caffeine-free") ? ["Caffeine-free"] : []),
      p.planPrice === undefined ? "Bought once" : "Once or on a plan",
    ],
    steps: p.tips
      .map((id) => TIP_BY_ID.get(id)?.title)
      .filter((t): t is string => Boolean(t))
      .slice(0, 2),
    pickedWhen: pickedWhen(p),
    once: `${usd(p.price)} once`,
    onPlan: p.planPrice === undefined ? null : `${perMonth(p.planPrice)} on a plan`,
  }));
}
