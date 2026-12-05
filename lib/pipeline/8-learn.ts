// Step 8. Learn: record what the customer does with the guide, and use it.
// Events (guide opened, a line ticked done or un-ticked) go to the store. "Tomorrow's tip"
// is picked from the lines they have not done yet, starting with the day after the last
// one they worked on. The same events are what a daily-tips feature would read next.
import { parseTime, sinceWake } from "@/lib/time";
import type { GuideEvent, GuideItem, StoredGuide } from "@/lib/types";

// Latest tick per line wins.
export function doneItems(events: GuideEvent[]): Set<string> {
  const done = new Set<string>();
  const sorted = [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const e of sorted) {
    if (!e.itemId) continue;
    if (e.type === "item_done") done.add(e.itemId);
    if (e.type === "item_undone") done.delete(e.itemId);
  }
  return done;
}

export type TomorrowTip = { day: number; item: GuideItem } | null;

export function tomorrowsTip(guide: StoredGuide, done: Set<string>): TomorrowTip {
  const undone = guide.items.filter((i) => !done.has(i.id));
  if (!undone.length) return null;
  const lastDay = guide.items.filter((i) => done.has(i.id)).reduce((m, i) => Math.max(m, i.day), 0);
  const byTime = (a: GuideItem, b: GuideItem) =>
    a.day - b.day ||
    sinceWake(parseTime(a.when) ?? 0, guide.profile.wake) -
      sinceWake(parseTime(b.when) ?? 0, guide.profile.wake);
  const next = undone.filter((i) => i.day > lastDay).sort(byTime)[0] ?? undone.sort(byTime)[0];
  return { day: next.day, item: next };
}
