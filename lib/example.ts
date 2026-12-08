// One example night: the real pipeline, steps 2 to 5 with the stand-in writer, for a made-up
// test customer, optionally with another lights-out time. No model, no storage, nothing
// typed by hand. The landing page's worked examples (lib/showcase.ts) are built the same way.
import { TIPS, TIP_BY_ID } from "@/lib/library/tips";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-standin";
import { parseTime, sinceWake, to12, to24 } from "@/lib/time";
import type { RawAnswers } from "@/lib/types";

export type ExampleLine = {
  tipId: string;
  when: number; // minutes after midnight
  time: string; // "9:45 pm", or "In the night" for a step with no clock time of its own
  what: string;
  because: string;
  product: boolean;
};

// The lights-out times a visitor can try, in minutes after midnight.
export const LIGHTS_OUT = [22 * 60, 22 * 60 + 30, 23 * 60, 23 * 60 + 30, 0];

// Night 1 of the customer's plan, in clock order. `bed` replaces their lights-out time.
export function exampleNight(answers: RawAnswers, bed?: number): ExampleLine[] {
  const asked = bed === undefined ? answers : { ...answers, bed_time: to24(bed) };
  const profile = buildProfile(asked); // step 2
  const candidates = selectCandidates(profile, safetyGate(profile, TIPS).allowed); // steps 3 and 4
  const night = standInDraft(profile, candidates).days[0]; // step 5, stand-in writer
  return night.items
    .map((item) => {
      const when = parseTime(item.when) ?? 0;
      const tip = TIP_BY_ID.get(item.tipId);
      return {
        tipId: item.tipId,
        when,
        time: tip?.slot === "night" ? "In the night" : to12(when),
        what: item.what,
        because: item.because,
        product: Boolean(tip?.product),
      };
    })
    .sort((a, b) => sinceWake(a.when, profile.wake) - sinceWake(b.when, profile.wake));
}
