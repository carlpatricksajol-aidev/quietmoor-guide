// The hand-off from the landing page to the quiz. Picking a goal in the hero, or a lights-out
// time beside the example, carries that answer in the address: clock times and choices only,
// nothing that identifies a person. Pure functions, so the tests can read them.
import { parseTime, to24 } from "@/lib/time";
import type { Goal, Obstacle } from "@/lib/types";

export const OBSTACLE_KEYS: Obstacle[] = [
  "racing_thoughts",
  "phone",
  "late_caffeine",
  "noise_light",
  "late_meals",
  "work_stress",
  "family",
  "irregular_hours",
];

export const GOAL_KEYS: Goal[] = ["fall_asleep", "stay_asleep", "wake_rested", "wind_down"];

export type Prefill = { goal: Goal; wake: number; bed: number; workEnd: number; obstacles: Obstacle[] };

export function prefillQuery(p: Partial<Prefill>): string {
  const q = new URLSearchParams();
  if (p.goal !== undefined) q.set("want", p.goal);
  if (p.wake !== undefined) q.set("up", to24(p.wake));
  if (p.bed !== undefined) q.set("out", to24(p.bed));
  if (p.workEnd !== undefined) q.set("end", to24(p.workEnd));
  if (p.obstacles?.length) q.set("keeps", p.obstacles.join(","));
  return q.toString();
}

// Reads the address back. Anything that is not a real time or a known choice is dropped, and
// with nothing usable the answer is null (the quiz then starts from its own defaults).
export function parsePrefill(search: string): Partial<Prefill> | null {
  const q = new URLSearchParams(search);
  const out: Partial<Prefill> = {};
  const time = (key: string) => {
    const v = q.get(key);
    return v === null ? null : parseTime(v);
  };
  const want = q.get("want");
  if (want !== null && (GOAL_KEYS as string[]).includes(want)) out.goal = want as Goal;
  const wake = time("up");
  const bed = time("out");
  const end = time("end");
  if (wake !== null) out.wake = wake;
  if (bed !== null) out.bed = bed;
  if (end !== null) out.workEnd = end;
  const keeps = (q.get("keeps") ?? "")
    .split(",")
    .filter((k): k is Obstacle => (OBSTACLE_KEYS as string[]).includes(k));
  if (keeps.length) out.obstacles = [...new Set(keeps)];
  return Object.keys(out).length ? out : null;
}
