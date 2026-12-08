// The sums the CEO dashboard shows, worked out from daily rows (lib/ceo/sample.ts).
// Nothing here knows the rows are a sample: give it real rows and the same pages hold.
import { PLANS } from "@/lib/plans";
import { CHANNEL_NAME, CHANNELS, PAID, type Channel, type Day } from "./sample";
import { dayLong, dayShort } from "./format";

export type Totals = {
  days: number;
  gross: number;
  discounts: number;
  refunds: number;
  net: number;
  cogs: number;
  shipping: number;
  fees: number;
  margin: number; // net sales less product, shipping and payment costs
  spend: number;
  afterAds: number; // margin less ad spend: what the day's trading kept
  fixed: number;
  profit: number; // after the fixed costs too
  orders: number;
  newCustomers: number;
  paidNewCustomers: number;
  paidSpend: number;
  firstOrderNet: number;
  renewalNet: number;
  sessions: number;
  quizStarts: number;
  quizDone: number;
  newSubs: number;
  cancelled: number;
  failedPayments: number;
  recoveredPayments: number;
};

const sumOf = <K extends string>(rec: Record<K, number>, keys: readonly K[]) => keys.reduce((s, k) => s + rec[k], 0);

export const newSubsOf = (d: Day) => PLANS.reduce((s, p) => s + d.newSubs[p.id], 0);
export const activeSubsOf = (d: Day) => PLANS.reduce((s, p) => s + d.activeSubs[p.id], 0);
export const spendOf = (d: Day) => sumOf(d.spend, CHANNELS);
export const marginOf = (d: Day) => d.net - d.cogs - d.shipping - d.fees;
export const afterAdsOf = (d: Day) => marginOf(d) - spendOf(d);
export const profitOf = (d: Day) => afterAdsOf(d) - d.fixed;
export const newCustomersOf = (d: Day) => sumOf(d.newCustomers, CHANNELS);
/** Net sales for every dollar of ad spend. */
export const merOf = (d: Day) => d.net / spendOf(d);

export function total(days: Day[]): Totals {
  const add = (f: (d: Day) => number) => days.reduce((s, d) => s + f(d), 0);
  const t = {
    days: days.length,
    gross: add((d) => d.gross),
    discounts: add((d) => d.discounts),
    refunds: add((d) => d.refunds),
    net: add((d) => d.net),
    cogs: add((d) => d.cogs),
    shipping: add((d) => d.shipping),
    fees: add((d) => d.fees),
    spend: add(spendOf),
    fixed: add((d) => d.fixed),
    orders: add((d) => d.orders),
    newCustomers: add(newCustomersOf),
    paidNewCustomers: add((d) => sumOf(d.newCustomers, PAID)),
    paidSpend: add((d) => sumOf(d.spend, PAID)),
    firstOrderNet: add((d) => d.firstOrderNet),
    renewalNet: add((d) => d.renewalNet),
    sessions: add((d) => d.sessions),
    quizStarts: add((d) => d.quizStarts),
    quizDone: add((d) => d.quizDone),
    newSubs: add(newSubsOf),
    cancelled: add((d) => d.cancelled),
    failedPayments: add((d) => d.failedPayments),
    recoveredPayments: add((d) => d.recoveredPayments),
  };
  const margin = t.net - t.cogs - t.shipping - t.fees;
  const afterAds = margin - t.spend;
  return { ...t, margin, afterAds, profit: afterAds - t.fixed };
}

/** The last `n` days, and the `n` days before them. */
export function periods(days: Day[], n: number): { now: Day[]; before: Day[] } {
  return { now: days.slice(-n), before: days.slice(-2 * n, -n) };
}

/** Change from `before` to `now` as a share of `before`; null when there is nothing to compare. */
export const change = (now: number, before: number): number | null =>
  before === 0 || !Number.isFinite(before) ? null : (now - before) / Math.abs(before);

// The profit and loss statement, top to bottom. `sign` is how the line enters the sum.
export type Line = { key: keyof Totals; name: string; kind: "in" | "out" | "sum"; note?: string };
export const STATEMENT: Line[] = [
  { key: "gross", name: "Gross sales", kind: "in" },
  { key: "discounts", name: "Discounts", kind: "out" },
  { key: "refunds", name: "Refunds", kind: "out" },
  { key: "net", name: "Net sales", kind: "sum" },
  { key: "cogs", name: "Product cost", kind: "out" },
  { key: "shipping", name: "Shipping", kind: "out" },
  { key: "fees", name: "Payment fees", kind: "out" },
  { key: "margin", name: "Gross margin", kind: "sum" },
  { key: "spend", name: "Ad spend", kind: "out" },
  { key: "afterAds", name: "Kept after ads", kind: "sum", note: "Contribution margin" },
  { key: "fixed", name: "Team, software, rent", kind: "out" },
  { key: "profit", name: "Operating profit", kind: "sum" },
];

// ---- Days or weeks ----

export type By = "day" | "week";
export type Group = { key: string; tick: string; title: string; days: Day[] };

/** The last `period` days one by one, or whole weeks of seven days ending yesterday (at least
 *  four), so no week is cut short. */
export function groupsOf(days: Day[], by: By, period: number): Group[] {
  if (by === "day") {
    return days.slice(-period).map((d) => ({ key: d.date, tick: dayShort(d.date), title: dayLong(d.date), days: [d] }));
  }
  const weeks = Math.min(Math.floor(days.length / 7), Math.max(4, Math.floor(period / 7)));
  const out: Group[] = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const block = days.slice(days.length - (k + 1) * 7, days.length - k * 7);
    const first = block[0].date;
    const last = block[block.length - 1].date;
    out.push({ key: first, tick: dayShort(first), title: `${dayShort(first)} to ${dayShort(last)}`, days: block });
  }
  return out;
}

/** Where the largest and the smallest value sit. */
export function extremes(values: number[]): { hi: number; lo: number } {
  let hi = 0;
  let lo = 0;
  values.forEach((v, i) => {
    if (v > values[hi]) hi = i;
    if (v < values[lo]) lo = i;
  });
  return { hi, lo };
}

export type ChannelRow = {
  id: Channel;
  name: string;
  spend: number;
  newCustomers: number;
  costPerNew: number | null;
};

export function channelRows(days: Day[]): ChannelRow[] {
  return CHANNELS.map((id) => {
    const spend = days.reduce((s, d) => s + d.spend[id], 0);
    const newCustomers = days.reduce((s, d) => s + d.newCustomers[id], 0);
    return {
      id,
      name: CHANNEL_NAME[id],
      spend,
      newCustomers,
      costPerNew: spend > 0 && newCustomers > 0 ? spend / newCustomers : null,
    };
  });
}

// ---- What changed yesterday ----
// Each measure is compared with its own average over the seven days before. The three that
// moved furthest are written out as plain sentences, by code: no model reads the numbers.

export type Note = { tone: "good" | "bad" | "flat"; text: string; move: number };

type Measure = {
  name: string;
  value: (days: Day[]) => number;
  upIsGood: boolean;
  show: (n: number) => string;
  floor: number; // moves smaller than this are not worth a line
};

const usd0 = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct1 = (n: number) => `${(n * 100).toFixed(1)}%`;
const ratio = (num: (d: Day) => number, den: (d: Day) => number) => (days: Day[]) =>
  days.reduce((s, d) => s + num(d), 0) / Math.max(1e-9, days.reduce((s, d) => s + den(d), 0));
const mean = (f: (d: Day) => number) => (days: Day[]) => days.reduce((s, d) => s + f(d), 0) / Math.max(1, days.length);

const MEASURES: Measure[] = [
  { name: "Net sales", value: mean((d) => d.net), upIsGood: true, show: usd0, floor: 0.06 },
  { name: "Ad spend", value: mean(spendOf), upIsGood: false, show: usd0, floor: 0.1 },
  ...PAID.map(
    (c): Measure => ({
      name: `${CHANNEL_NAME[c]} cost per new customer`,
      value: ratio((d) => d.spend[c], (d) => d.newCustomers[c]),
      upIsGood: false,
      show: usd0,
      floor: 0.12,
    }),
  ),
  { name: "New plans started", value: mean(newSubsOf), upIsGood: true, show: (n) => Math.round(n).toLocaleString("en-US"), floor: 0.1 },
  { name: "Refunds as a share of sales", value: ratio((d) => d.refunds, (d) => d.gross), upIsGood: false, show: pct1, floor: 0.15 },
  { name: "Plans cancelled", value: mean((d) => d.cancelled), upIsGood: false, show: (n) => Math.round(n).toLocaleString("en-US"), floor: 0.12 },
  {
    name: "Failed payments won back",
    value: ratio((d) => d.recoveredPayments, (d) => d.failedPayments),
    upIsGood: true,
    show: (n) => `${Math.round(n * 100)}%`,
    floor: 0.1,
  },
  { name: "Quiz finish rate", value: ratio((d) => d.quizDone, (d) => d.quizStarts), upIsGood: true, show: (n) => `${Math.round(n * 100)}%`, floor: 0.05 },
];

export function whatChanged(days: Day[], count = 3): Note[] {
  const yesterday = days.slice(-1);
  const week = days.slice(-8, -1);
  if (!yesterday.length || week.length < 7) return [];
  const notes: Note[] = [];
  for (const m of MEASURES) {
    const now = m.value(yesterday);
    const usual = m.value(week);
    const move = change(now, usual);
    if (move === null || Math.abs(move) < m.floor) continue;
    const up = move > 0;
    notes.push({
      tone: up === m.upIsGood ? "good" : "bad",
      move: Math.abs(move) / m.floor, // how far past its own floor: makes measures comparable
      text: `${m.name}: ${m.show(now)}, ${Math.round(Math.abs(move) * 100)}% ${up ? "above" : "below"} the 7-day average of ${m.show(usual)}.`,
    });
  }
  notes.sort((a, b) => b.move - a.move);
  if (!notes.length) return [{ tone: "flat", move: 0, text: "Nothing moved far from its 7-day average yesterday." }];
  return notes.slice(0, count);
}
