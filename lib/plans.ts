// The three made-up subscription plans, and the sums the pages show. Every saving and every
// "instead of" figure is worked out here from the catalogue prices; none is typed by hand.
// Nothing on this site can be bought: /checkout shows an order summary and stops.
import { PRODUCTS, listNames, product, type Product, type ProductId } from "@/lib/products";

export type PlanId = "evening" | "day-evening" | "whole-routine";

export type Plan = {
  id: PlanId;
  name: string;
  monthly: ProductId[]; // delivered every 30 days
  firstBox: ProductId[]; // sent once, in the first box
  monthlyPrice: number;
  firstBoxPrice?: number; // when the first box costs something other than a month
  line: string; // what it is, in one sentence
  bestIf: string; // who it suits, in one line
};

export const PLAN_TERMS = ["Delivered every 30 days", "Skip, pause or cancel any time", "Free shipping on plans"];

export const PLANS: Plan[] = [
  {
    id: "evening",
    name: "Evening",
    monthly: ["evening-blend"],
    firstBox: [],
    monthlyPrice: 39,
    line: "Evening Blend, delivered every 30 days.",
    bestIf: "Best if evenings are your only trouble",
  },
  {
    id: "day-evening",
    name: "Day and Evening",
    monthly: ["evening-blend", "day-blend"],
    firstBox: [],
    monthlyPrice: 69,
    line: "Evening Blend and Day Blend, delivered every 30 days.",
    bestIf: "Best if caffeine runs late in your day",
  },
  {
    id: "whole-routine",
    name: "Whole Routine",
    monthly: ["evening-blend", "day-blend"],
    firstBox: ["night-notes", "quiet-kit", "phone-rest"],
    monthlyPrice: 69,
    firstBoxPrice: 129,
    line: "Both blends every 30 days, with Night Notes, Quiet Kit and Phone Rest in the first box.",
    bestIf: "Best if you want everything set up at once",
  },
];

export const PLAN_BY_ID = new Map<string, Plan>(PLANS.map((p) => [p.id, p]));

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// What the monthly products cost on a plan when each is taken on its own.
export function monthlySeparately(plan: Plan): number {
  return sum(plan.monthly.map((id) => product(id).planPrice ?? product(id).price));
}

// Dollars a month the plan saves against taking its products on separate plans. 0 when none.
export function monthlySaving(plan: Plan): number {
  return Math.max(0, monthlySeparately(plan) - plan.monthlyPrice);
}

// What the first box costs with nothing added.
export function firstBoxPrice(plan: Plan): number {
  return plan.firstBoxPrice ?? plan.monthlyPrice;
}

// What the first box would cost with its one-off things bought at their own prices.
export function firstBoxSeparately(plan: Plan): number {
  return plan.monthlyPrice + sum(plan.firstBox.map((id) => product(id).price));
}

export function firstBoxSaving(plan: Plan): number {
  return Math.max(0, firstBoxSeparately(plan) - firstBoxPrice(plan));
}

// The monthly price spread over 30 nights, to the cent: 39 a month is 1.3 a night.
export function perNight(plan: Plan): number {
  return Math.round((plan.monthlyPrice / 30) * 100) / 100;
}

// "What you get", in plain words, built from the catalogue: what comes every month, what
// comes once in the first box, and the plan itself.
export function planContents(plan: Plan): string[] {
  const monthly = plan.monthly.map((id) => `${product(id).size} of ${product(id).name} each month`);
  const once = plan.firstBox.length
    ? [`${listNames(plan.firstBox.map((id) => product(id).name))} in your first box`]
    : [];
  return [...monthly, ...once, "Your 7-night plan"];
}

// What can be added to a plan's first box: the things that are not drinks and not already in it.
export function addOnsFor(plan: Plan): Product[] {
  return PRODUCTS.filter((p) => !p.ingestible && !plan.firstBox.includes(p.id) && !plan.monthly.includes(p.id));
}

export type Order = {
  plan: Plan;
  addOns: Product[];
  firstBoxTotal: number;
  monthly: number;
};

export function orderFor(plan: Plan, addIds: string[] = []): Order {
  const allowed = addOnsFor(plan);
  const addOns = allowed.filter((p) => addIds.includes(p.id));
  return {
    plan,
    addOns,
    firstBoxTotal: firstBoxPrice(plan) + sum(addOns.map((p) => p.price)),
    monthly: plan.monthlyPrice,
  };
}

// The address of the order summary: /checkout?plan=evening&add=night-notes,quiet-kit&from=<guide id>
export function checkoutHref(planId: PlanId, addIds: string[] = [], from?: string): string {
  const q = new URLSearchParams({ plan: planId });
  if (addIds.length) q.set("add", addIds.join(","));
  if (from) q.set("from", from);
  return `/checkout?${q.toString()}`;
}

// Reads that address back. Anything that is not a real plan or a real add-on is dropped.
export function parseOrder(query: URLSearchParams): Order | null {
  const plan = PLAN_BY_ID.get(query.get("plan") ?? "");
  if (!plan) return null;
  const ids = (query.get("add") ?? "").split(",").filter(Boolean);
  return orderFor(plan, ids);
}
