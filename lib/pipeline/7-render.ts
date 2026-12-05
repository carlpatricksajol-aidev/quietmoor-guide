// Step 7. Render: shape the stored guide into what the page (and the printed PDF) shows.
// Days in order, lines in clock order from the moment the customer gets up, times in 12-hour form.
import { TIP_BY_ID } from "@/lib/library/tips";
import { sinceWake, parseTime, to12 } from "@/lib/time";
import type { GuideItem, Slot, StoredGuide } from "@/lib/types";

// What kind of step a line is, for the page: its part of the day, or the product itself.
export type LineKind = Slot | "product";

export type LineView = {
  id: string;
  tipId: string;
  kind: LineKind;
  time: string;
  what: string;
  how: string;
  because: string;
  done: boolean;
};

export type DayView = { day: number; focus: string; lines: LineView[] };

// The night the customer is on: the first one with a step not done yet. When everything is
// done it is the last night, so the page still has a night to show.
export function currentNight(days: { day: number; lines: { done: boolean }[] }[]): number {
  const open = days.find((d) => d.lines.some((l) => !l.done));
  return open?.day ?? days[days.length - 1]?.day ?? 1;
}

export type GuideView = {
  id: string;
  title: string;
  intro: string;
  firstName: string;
  wake: string;
  bed: string;
  made: string;
  safetyLines: string[];
  days: DayView[];
  currentNight: number;
  // False when the safety gate left the product out: then the page shows no product picture.
  hasProduct: boolean;
  writerLabel: string;
  total: number;
  doneCount: number;
};

function order(a: GuideItem, b: GuideItem, wake: number): number {
  return sinceWake(parseTime(a.when) ?? 0, wake) - sinceWake(parseTime(b.when) ?? 0, wake);
}

export function renderGuide(g: StoredGuide, done: Set<string>): GuideView {
  const days: DayView[] = [];
  for (let d = 1; d <= 7; d++) {
    const items = g.items.filter((i) => i.day === d).sort((a, b) => order(a, b, g.profile.wake));
    if (!items.length) continue;
    days.push({
      day: d,
      focus: g.focus[d] ?? "",
      lines: items.map((i) => ({
        id: i.id,
        tipId: i.tipId,
        kind: TIP_BY_ID.get(i.tipId)?.product ? "product" : (TIP_BY_ID.get(i.tipId)?.slot ?? "evening"),
        // Steps for the middle of the night have no clock time of their own.
        time: TIP_BY_ID.get(i.tipId)?.slot === "night" ? "In the night" : to12(parseTime(i.when) ?? 0),
        what: i.what,
        how: i.how,
        because: i.because,
        done: done.has(i.id),
      })),
    });
  }
  return {
    id: g.id,
    title: g.title,
    intro: g.intro,
    firstName: g.profile.firstName,
    wake: to12(g.profile.wake),
    bed: to12(g.profile.bed),
    made: new Date(g.createdAt).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }),
    safetyLines: g.safetyLines,
    days,
    currentNight: currentNight(days),
    hasProduct: g.items.some((i) => TIP_BY_ID.get(i.tipId)?.product),
    writerLabel:
      g.writer === "model"
        ? `Written by ${g.model}`
        : `Sample writer (${g.fallback ?? "no model key set"})`,
    total: g.items.length,
    doneCount: g.items.filter((i) => done.has(i.id)).length,
  };
}
