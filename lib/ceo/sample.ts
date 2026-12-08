// The sample store behind the CEO dashboard. Quietmoor is a made-up brand, so it has no
// orders: this file makes them up, one day at a time, from 1 January 2026 to yesterday.
// Every day's numbers come from that day's own date, so the history never changes when the
// page is opened again tomorrow. In a real store each field below is filled from a source:
// orders and refunds from Shopify, renewals and failed payments from the subscription app,
// spend from the ad platforms, quiz counts from this app's own tables. Everything the
// dashboard shows is then worked out from these rows by lib/ceo/pnl.ts.
import { PLANS, type PlanId } from "@/lib/plans";
import { PRODUCTS, type ProductId } from "@/lib/products";

export type Channel = "meta" | "google" | "tiktok" | "email" | "direct";
export const PAID: Channel[] = ["meta", "google", "tiktok"];
export const CHANNELS: Channel[] = ["meta", "google", "tiktok", "email", "direct"];
export const CHANNEL_NAME: Record<Channel, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  email: "Email and SMS",
  direct: "Direct and search",
};

export type Day = {
  date: string; // yyyy-mm-dd
  // The quiz
  sessions: number;
  quizStarts: number;
  quizDone: number;
  // Customers and orders
  newCustomers: Record<Channel, number>;
  newSubs: Record<PlanId, number>;
  onceOrders: number; // orders with no plan
  renewals: number;
  orders: number;
  // Subscribers
  activeSubs: Record<PlanId, number>; // at the end of the day
  cancelled: number;
  failedPayments: number;
  recoveredPayments: number;
  // Money in
  gross: number;
  discounts: number;
  refunds: number;
  net: number;
  firstOrderNet: number; // net sales from first orders
  renewalNet: number;
  // Money out
  cogs: number;
  shipping: number;
  fees: number;
  spend: Record<Channel, number>;
  fixed: number; // team, software, rent: the same every day of a month
  // Products
  units: Record<ProductId, number>;
  productNet: Record<ProductId, number>;
  productCogs: Record<ProductId, number>;
};

// What one unit costs to make and pack. Made up with the rest of the brand.
export const UNIT_COST: Record<ProductId, number> = {
  "evening-blend": 9.2,
  "day-blend": 8.6,
  "night-notes": 5.9,
  "quiet-kit": 7.4,
  "phone-rest": 16.5,
};

const SHIP_PER_ORDER = 5.4;
const FEE_RATE = 0.029;
const FEE_FIXED = 0.3;
const FIXED_PER_DAY = 19500;
export const MONTH_TARGET = 5_500_000; // the sample net sales target for a month

const START = Date.UTC(2026, 0, 1);
const DAY_MS = 86_400_000;

// A small seeded generator: the same seed always gives the same numbers.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const dayNumber = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - START) / DAY_MS);

// Weekends are quieter, and the last week of November is the sale.
function season(ms: number): { demand: number; discount: number } {
  const d = new Date(ms);
  const dow = d.getUTCDay();
  let demand = dow === 0 ? 0.9 : dow === 6 ? 0.86 : dow === 1 ? 1.06 : 1;
  let discount = 0.035;
  if (d.getUTCMonth() === 10 && d.getUTCDate() >= 24 && d.getUTCDate() <= 30) {
    demand *= d.getUTCDate() >= 27 ? 1.9 : 1.45;
    discount = 0.14;
  }
  if (d.getUTCMonth() === 0 && d.getUTCDate() <= 14) demand *= 1.18; // new-year resolutions
  return { demand, discount };
}

// Now and then a paid channel has a bad few days: the same people cost more to reach.
function badStretch(n: number, salt: number): boolean {
  const block = Math.floor((n + salt * 3) / 11);
  return rng(block * 97 + salt * 7919)() < 0.34 && (n + salt * 3) % 11 < 4;
}

const PLAN_SHARE: Record<PlanId, number> = { evening: 0.46, "day-evening": 0.33, "whole-routine": 0.21 };
const BASE_CAC: Record<"meta" | "google" | "tiktok", number> = { meta: 66, google: 52, tiktok: 88 };
const SPEND_SHARE: Record<"meta" | "google" | "tiktok", number> = { meta: 0.61, google: 0.24, tiktok: 0.15 };
// Of every 100 orders with no plan, how many are each product.
const ONCE_MIX: Record<ProductId, number> = {
  "evening-blend": 0.38,
  "day-blend": 0.17,
  "night-notes": 0.19,
  "quiet-kit": 0.17,
  "phone-rest": 0.09,
};

const price = (id: ProductId) => PRODUCTS.find((p) => p.id === id)!.price;
const zeroProducts = () => Object.fromEntries(PRODUCTS.map((p) => [p.id, 0])) as Record<ProductId, number>;

/** Every day from 1 January 2026 up to and including `lastDate` (yyyy-mm-dd). */
export function buildDays(lastDate: string): Day[] {
  const last = Date.parse(`${lastDate}T00:00:00Z`);
  const days: Day[] = [];
  let subs: Record<PlanId, number> = { evening: 22_300, "day-evening": 16_000, "whole-routine": 10_200 };

  for (let ms = START, n = 0; ms <= last; ms += DAY_MS, n++) {
    const r = rng(n * 2654435761 + 17);
    const noise = (spread: number) => 1 + (r() * 2 - 1) * spread;
    const { demand, discount } = season(ms);
    const growth = 1 + n * 0.0006; // the budget grows a little through the year

    // Ad spend, then the new customers it bought.
    const spend = { meta: 0, google: 0, tiktok: 0, email: 0, direct: 0 } as Record<Channel, number>;
    const newCustomers = { meta: 0, google: 0, tiktok: 0, email: 0, direct: 0 } as Record<Channel, number>;
    const budget = 43_000 * growth * (0.75 + demand * 0.25) * noise(0.05);
    PAID.forEach((c, i) => {
      const paid = c as "meta" | "google" | "tiktok";
      const bad = badStretch(n, i + 1);
      spend[c] = Math.round(budget * SPEND_SHARE[paid] * noise(0.08) * (bad ? 1.18 : 1));
      const cac = (BASE_CAC[paid] * noise(0.09) * (bad ? 1.42 : 1)) / (0.55 + demand * 0.45);
      newCustomers[c] = Math.round(spend[c] / cac);
    });
    spend.email = Math.round(1_150 * noise(0.04)); // the sending tool, not ads
    newCustomers.email = Math.round(62 * demand * growth * noise(0.15));
    newCustomers.direct = Math.round(168 * demand * growth * noise(0.12));
    const newTotal = CHANNELS.reduce((s, c) => s + newCustomers[c], 0);

    // The quiz: most new customers come through it.
    const quizDone = Math.round(newTotal / (0.108 * noise(0.06)));
    const quizStarts = Math.round(quizDone / (0.71 * noise(0.04)));
    const sessions = Math.round(quizStarts / (0.235 * noise(0.05)));

    // New plans, by plan. The rest of the new customers buy once.
    const newSubsTotal = Math.round(newTotal * 0.27 * noise(0.07));
    const newSubs = { evening: 0, "day-evening": 0, "whole-routine": 0 } as Record<PlanId, number>;
    newSubs.evening = Math.round(newSubsTotal * PLAN_SHARE.evening * noise(0.06));
    newSubs["day-evening"] = Math.round(newSubsTotal * PLAN_SHARE["day-evening"] * noise(0.06));
    newSubs["whole-routine"] = Math.max(0, newSubsTotal - newSubs.evening - newSubs["day-evening"]);
    const repeatOnce = Math.round(410 * demand * growth * noise(0.1)); // customers buying once again
    const onceOrders = newTotal - newSubsTotal + repeatOnce;

    // Renewals: one thirtieth of the plans are due each day. Some cards fail; most are won back.
    const units = zeroProducts();
    const productNet = zeroProducts();
    const productCogs = zeroProducts();
    let gross = 0;
    let renewalGross = 0;
    let firstGross = 0;
    let renewals = 0;
    let failedPayments = 0;
    let recoveredPayments = 0;
    let cancelled = 0;
    const sell = (id: ProductId, count: number, each: number) => {
      units[id] += count;
      productNet[id] += count * each;
      productCogs[id] += count * UNIT_COST[id];
    };
    for (const plan of PLANS) {
      const due = Math.round((subs[plan.id] / 30) * noise(0.03));
      const failed = Math.round(due * 0.062 * noise(0.12));
      const recovered = Math.round(failed * 0.61 * noise(0.1));
      const paid = due - failed + recovered;
      const left = Math.round(subs[plan.id] * 0.0031 * noise(0.1)) + (failed - recovered);
      failedPayments += failed;
      recoveredPayments += recovered;
      renewals += paid;
      cancelled += left;
      renewalGross += paid * plan.monthlyPrice;
      // A plan's price is shared between its monthly products by their list prices.
      const list = plan.monthly.reduce((s, id) => s + price(id), 0);
      for (const id of plan.monthly) sell(id, paid, (plan.monthlyPrice * price(id)) / list);

      const first = plan.firstBoxPrice ?? plan.monthlyPrice;
      const firstIds = [...plan.monthly, ...plan.firstBox];
      const firstList = firstIds.reduce((s, id) => s + price(id), 0);
      firstGross += newSubs[plan.id] * first;
      for (const id of firstIds) sell(id, newSubs[plan.id], (first * price(id)) / firstList);

      subs = { ...subs, [plan.id]: subs[plan.id] + newSubs[plan.id] - left };
    }
    let onceGross = 0;
    for (const p of PRODUCTS) {
      const count = Math.round(onceOrders * ONCE_MIX[p.id] * noise(0.07) * 1.12); // 1.12 items an order
      onceGross += count * p.price;
      sell(p.id, count, p.price);
    }
    const newOnceShare = (newTotal - newSubsTotal) / Math.max(1, onceOrders);
    firstGross += onceGross * newOnceShare;
    gross = renewalGross + firstGross + onceGross * (1 - newOnceShare);

    // Discounts apply to first orders and one-off orders, not to renewals.
    const discounts = (gross - renewalGross) * discount * noise(0.1);
    const refunds = gross * 0.024 * noise(0.18);
    const net = gross - discounts - refunds;
    const keep = net / gross; // spread discounts and refunds over the products
    for (const p of PRODUCTS) productNet[p.id] *= keep;

    const orders = renewals + newSubsTotal + onceOrders;
    const cogs = PRODUCTS.reduce((s, p) => s + productCogs[p.id], 0);

    days.push({
      date: iso(ms),
      sessions,
      quizStarts,
      quizDone,
      newCustomers,
      newSubs,
      onceOrders,
      renewals,
      orders,
      activeSubs: subs,
      cancelled,
      failedPayments,
      recoveredPayments,
      gross,
      discounts,
      refunds,
      net,
      firstOrderNet: firstGross * (1 - discount) * 0.976,
      renewalNet: renewalGross * 0.976,
      cogs,
      shipping: orders * SHIP_PER_ORDER,
      fees: net * FEE_RATE + orders * FEE_FIXED,
      spend,
      fixed: FIXED_PER_DAY,
      units,
      productNet,
      productCogs,
    });
  }
  return days;
}

// How many of each month's new subscribers are still active one, two, three ... months on.
// The sample store keeps totals, not people, so this table follows a curve of its own
// (most cancellations come in the first two months) with a small difference per month.
export type Cohort = { month: string; started: number; kept: (number | null)[] };

export function buildCohorts(days: Day[], months = 7): Cohort[] {
  const curve = [0.86, 0.77, 0.71, 0.67, 0.64, 0.62];
  const byMonth = new Map<string, number>();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + PLANS.reduce((s, p) => s + d.newSubs[p.id], 0));
  }
  const keys = [...byMonth.keys()];
  const lastIndex = keys.length - 1;
  return keys.slice(-months, -1).map((month) => {
    const age = lastIndex - keys.indexOf(month); // whole months since this group started
    const r = rng(Number(month.replace("-", "")) * 31);
    const lift = (r() - 0.5) * 0.04;
    return {
      month,
      started: byMonth.get(month)!,
      kept: curve.map((c, i) => (i < age ? Math.min(0.97, c + lift * (1 + i * 0.3)) : null)),
    };
  });
}

// Why people cancel, as they say it on the way out. Sample shares.
export const CANCEL_REASONS: { reason: string; share: number }[] = [
  { reason: "I still have plenty left", share: 0.31 },
  { reason: "It costs too much", share: 0.22 },
  { reason: "It was not for me", share: 0.19 },
  { reason: "I only wanted to try it", share: 0.16 },
  { reason: "Something else", share: 0.12 },
];
