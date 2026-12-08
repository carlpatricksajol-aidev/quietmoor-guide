// The dashboard's "live" figures: counted from this demo's own database, where every quiz
// taken on the site is stored. These are real, and small: the only customers are testers.
import type { Goal } from "@/lib/types";
import type { Overview } from "@/lib/store";

export type Live = {
  guides: number;
  last7: number;
  byModel: number; // written by the model (the rest by the stand-in writer, when no key is set)
  meanSeconds: number | null;
  meanCost: number | null;
  totalCost: number;
  rejected: number; // lines the code rules threw out
  rewritten: number; // lines the second model sent back for being generic
  safetyYes: number; // guides where a safety answer removed the product steps
  goals: { goal: Goal; count: number }[];
  opened: number; // guides opened again after they were made
  ticked: number; // steps marked done, less those unmarked
  withTick: number; // guides with at least one step done
  firstAt: string | null;
};

export const GOAL_NAME: Record<Goal, string> = {
  fall_asleep: "Falling asleep",
  stay_asleep: "Staying asleep",
  wake_rested: "Waking rested",
  wind_down: "Winding down",
};

export function summarise(o: Overview, now: number): Live {
  const g = o.guides;
  const timed = g.filter((x) => x.writer === "model");
  const costed = g.filter((x) => x.usage?.costUsd != null);
  const goals = new Map<Goal, number>();
  for (const x of g) goals.set(x.goal, (goals.get(x.goal) ?? 0) + 1);
  const done = new Map<string, number>();
  let opened = 0;
  for (const e of o.events) {
    if (e.type === "guide_opened") opened++;
    else done.set(e.guideId, (done.get(e.guideId) ?? 0) + (e.type === "item_done" ? 1 : -1));
  }
  const ticks = [...done.values()].map((n) => Math.max(0, n));
  const totalCost = costed.reduce((s, x) => s + (x.usage!.costUsd as number), 0);
  return {
    guides: g.length,
    last7: g.filter((x) => Date.parse(x.createdAt) >= now - 7 * 86_400_000).length,
    byModel: timed.length,
    meanSeconds: timed.length ? timed.reduce((s, x) => s + x.ms, 0) / timed.length / 1000 : null,
    meanCost: costed.length ? totalCost / costed.length : null,
    totalCost,
    rejected: g.reduce((s, x) => s + (x.checks?.rejected?.length ?? 0), 0),
    rewritten: g.reduce((s, x) => s + (x.checks?.rewritten ?? 0), 0),
    safetyYes: g.filter((x) => x.safetyYes).length,
    goals: [...goals].map(([goal, count]) => ({ goal, count })).sort((a, b) => b.count - a.count),
    opened,
    ticked: ticks.reduce((s, n) => s + n, 0),
    withTick: ticks.filter((n) => n > 0).length,
    firstAt: g.length ? g.map((x) => x.createdAt).sort()[0] : null,
  };
}
