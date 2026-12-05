// Two brakes so a public link cannot run up a model bill.
//   - allow(): a few guides per connection per ten minutes. Held in memory, so on a host that
//     runs several copies of the server it is per copy. It slows one visitor down; it is not
//     the spending limit.
//   - underDailyCap(): the spending limit. It counts the guides stored since midnight UTC,
//     in the database, so it holds however many copies of the server are running.
import type { Store } from "@/lib/store";

const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = Number(process.env.GUIDES_PER_10_MIN || 5);
const PER_DAY = Number(process.env.GUIDES_PER_DAY || 60);

export async function underDailyCap(store: Store, now = Date.now()): Promise<boolean> {
  const midnight = `${new Date(now).toISOString().slice(0, 10)}T00:00:00.000Z`;
  return (await store.countGuidesSince(midnight, PER_DAY)) < PER_DAY;
}

const hits = new Map<string, number[]>();
let day = "";
let today = 0;

export function allow(who: string, now = Date.now()): boolean {
  const d = new Date(now).toISOString().slice(0, 10);
  if (d !== day) {
    day = d;
    today = 0;
    hits.clear();
  }
  if (today >= PER_DAY) return false;
  const recent = (hits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_WINDOW) {
    hits.set(who, recent);
    return false;
  }
  recent.push(now);
  hits.set(who, recent);
  today += 1;
  return true;
}
