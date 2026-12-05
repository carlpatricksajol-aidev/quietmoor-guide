// Step 3. Safety gate. Plain code, no model.
// A "yes" on a safety question does two things the writer cannot undo:
//   1. every tip marked unsafe for that answer is taken out of the library for this customer;
//   2. a fixed line telling them to check with a doctor is attached to the guide.
// Step 6 checks again that nothing removed here came back.
import { BRAND } from "@/lib/brand";
import type { Profile, SafetyFlag, Tip } from "@/lib/types";

export const SAFETY_LINE: Record<SafetyFlag, string> = {
  pregnant: `You told us you are pregnant or nursing. Talk to your doctor or midwife before you take ${BRAND.product} or change your routine.`,
  medication: `You told us you take prescription medication. Ask your doctor or pharmacist before you take ${BRAND.product}.`,
  condition: `You told us you have a diagnosed medical condition. Show this plan to your doctor before you start it.`,
};

export const PRODUCT_LEFT_OUT = `We have left the ${BRAND.product} steps out of this plan until you have had that conversation.`;

export type SafetyResult = {
  allowed: Tip[];
  removed: Tip[];
  lines: string[];
};

export function safetyGate(profile: Profile, library: Tip[]): SafetyResult {
  const flags = new Set(profile.flags);
  const allowed: Tip[] = [];
  const removed: Tip[] = [];
  for (const tip of library) {
    if (tip.unsafeFor?.some((f) => flags.has(f))) removed.push(tip);
    else allowed.push(tip);
  }
  const lines = profile.flags.map((f) => SAFETY_LINE[f]);
  if (removed.some((t) => t.product)) lines.push(PRODUCT_LEFT_OUT);
  return { allowed, removed, lines };
}
