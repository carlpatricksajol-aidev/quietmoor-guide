// A small brake so a public link cannot run up a model bill: a few guides per connection
// per ten minutes, and a daily ceiling for everyone together. Held in memory, so it resets
// when the server restarts; on a multi-instance host it is per instance.
const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = Number(process.env.GUIDES_PER_10_MIN || 5);
const PER_DAY = Number(process.env.GUIDES_PER_DAY || 300);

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
