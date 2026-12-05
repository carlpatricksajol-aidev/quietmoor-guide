// Step 4. Select, don't invent.
// Score every allowed tip against the profile, keep the ones that fit, and work out the
// clock time each lands on in this customer's day. The writer only ever sees this list.
import { CAFFEINE_LABEL, GOAL_LABEL, OBSTACLE_LABEL, WORK_LABEL } from "@/lib/quiz/questions";
import { insideDay, to12, wrap } from "@/lib/time";
import type { Candidate, Profile, Reason, Slot, Tip } from "@/lib/types";

export const MAX_CANDIDATES = 14;

export type Group = "day" | "evening" | "night";
export function groupOf(slot: Slot): Group {
  if (slot === "morning" || slot === "afternoon") return "day";
  if (slot === "evening" || slot === "wind_down") return "evening";
  return "night";
}

export function clockFor(tip: Tip, p: Profile): number | null {
  const ref = tip.anchor.ref === "wake" ? p.wake : tip.anchor.ref === "bed" ? p.bed : p.workEnd;
  if (ref === null) return null;
  return wrap(ref + tip.anchor.offsetMin);
}

function scoreTip(tip: Tip, p: Profile): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  let score = 0;

  for (const o of tip.obstacles ?? []) {
    if (p.obstacles.includes(o)) {
      score += 4;
      reasons.push({ answerKey: "obstacles", detail: OBSTACLE_LABEL[o] });
    }
  }
  if (tip.caffeine?.includes(p.caffeine)) {
    score += 4;
    reasons.push({ answerKey: "caffeine", detail: CAFFEINE_LABEL[p.caffeine] });
  }
  if (tip.goals?.includes(p.goal)) {
    score += 2;
    reasons.push({ answerKey: "goal", detail: GOAL_LABEL[p.goal] });
  }
  if (tip.work?.includes(p.work)) {
    score += tip.onlyWork ? 5 : 1;
    reasons.push({ answerKey: "schedule", detail: WORK_LABEL[p.work] });
  }
  if (tip.base) {
    score += 1;
    reasons.push({ answerKey: "schedule", detail: `${to12(p.wake)} to ${to12(p.bed)}` });
  }
  return { score, reasons };
}

export function selectCandidates(profile: Profile, allowed: Tip[]): Candidate[] {
  const scored: Candidate[] = [];
  for (const tip of allowed) {
    if (tip.onlyWork && !tip.onlyWork.includes(profile.work)) continue;
    if (tip.notWork?.includes(profile.work)) continue;
    if (tip.notIfTried?.some((t) => profile.tried.includes(t))) continue;
    if (tip.caffeine && profile.caffeine === "none") continue;

    const when = clockFor(tip, profile);
    if (when === null) continue; // needs a finish time they did not give
    if (!insideDay(when, profile.wake, profile.bed)) continue;

    const { score, reasons } = scoreTip(tip, profile);
    // A tip stays only when something they said points at it.
    const tied = reasons.some((r) => r.answerKey !== "schedule") || tip.base || tip.onlyWork;
    if (!tied || score < 1) continue;
    scored.push({ tip, when, score, reasons });
  }

  scored.sort((a, b) => b.score - a.score || a.tip.id.localeCompare(b.tip.id));

  // Take the best fits, but make sure the day, the evening and the night are each covered.
  // The product they bought and their own lights-out time are always in, when the gate allows them.
  const picked: Candidate[] = scored.filter((c) => c.tip.product || c.tip.id === "lights-out");
  for (const g of ["day", "evening", "night"] as Group[]) {
    for (const c of scored.filter((c) => groupOf(c.tip.slot) === g).slice(0, 2)) {
      if (!picked.includes(c)) picked.push(c);
    }
  }
  for (const c of scored) {
    if (picked.length >= MAX_CANDIDATES) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked.sort((a, b) => b.score - a.score || a.tip.id.localeCompare(b.tip.id));
}
