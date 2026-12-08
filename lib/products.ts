// The made-up range a plan can draw on. Nothing here is a real product.
// Each product lists the approved steps it goes with (lib/library/tips.ts) and the quiz
// answers that point to it. Step 9 (lib/pipeline/9-recommend.ts) reads this list; the copy
// below is the only product copy the site shows: no ingredients, no claims. The prices are
// made up with the rest of the brand, and nothing on this site can be bought.
import type { Caffeine, Goal, Obstacle, WorkPattern } from "@/lib/types";

export type ProductId = "evening-blend" | "day-blend" | "night-notes" | "quiet-kit" | "phone-rest";

export type Product = {
  id: ProductId;
  name: string;
  kind: string; // what it is, in a few words
  line: string; // the one approved sentence about it
  ingestible: boolean; // something you eat or drink: never recommended after a safety yes
  price: number; // bought once, in US dollars
  planPrice?: number; // each month on a plan; only the drink mixes have one
  size: string; // what is in the box
  tips: string[]; // approved step ids this product goes with
  // The answers that point to it, in the order a reason is looked for.
  obstacles?: Obstacle[];
  caffeine?: Caffeine[];
  work?: WorkPattern[];
  goals?: Goal[];
};

// The order of this list is the fixed order that breaks a tie.
export const PRODUCTS: Product[] = [
  {
    id: "evening-blend",
    name: "Evening Blend",
    kind: "Caffeine-free evening drink mix",
    line: "A caffeine-free evening drink mix. Mix one serving as the label says and drink it warm.",
    ingestible: true,
    price: 48,
    planPrice: 39,
    size: "30 servings",
    tips: ["evening-blend"],
  },
  {
    id: "day-blend",
    name: "Day Blend",
    kind: "Caffeine-free daytime drink mix",
    line: "A caffeine-free daytime drink mix, for the cup you would have after lunch.",
    ingestible: true,
    price: 44,
    planPrice: 36,
    size: "30 servings",
    tips: ["caffeine-cutoff", "decaf-swap"],
    obstacles: ["late_caffeine"],
    caffeine: ["afternoon", "evening"],
  },
  {
    id: "night-notes",
    name: "Night Notes",
    kind: "Bedside notebook and pencil",
    line: "A cloth-bound bedside notebook and pencil, for the list you write before bed.",
    ingestible: false,
    price: 24,
    size: "A5, 160 pages, with pencil",
    tips: ["worry-list", "notepad-night", "work-shutdown", "tomorrow-ready"],
    obstacles: ["racing_thoughts", "work_stress"],
  },
  {
    id: "quiet-kit",
    name: "Quiet Kit",
    kind: "Sleep mask and earplugs",
    line: "A soft sleep mask and foam earplugs in a tin.",
    ingestible: false,
    price: 28,
    size: "Mask and 6 pairs of earplugs",
    tips: ["mask-earplugs", "cool-dark-room", "steady-sound", "shift-blackout"],
    obstacles: ["noise_light", "family"],
    work: ["night_shift"],
  },
  {
    id: "phone-rest",
    name: "Phone Rest",
    kind: "A place for your phone at night",
    line: "A felt-lined box where your phone charges, away from the bed.",
    ingestible: false,
    price: 58,
    size: "Fits phones up to 6.9 in",
    tips: ["screens-off", "no-phone-night"],
    obstacles: ["phone"],
  },
];

export const PRODUCT_BY_ID = new Map<string, Product>(PRODUCTS.map((p) => [p.id, p]));

export function product(id: ProductId): Product {
  return PRODUCT_BY_ID.get(id)!;
}

// "Evening Blend", "Evening Blend and Day Blend", "A, B and C".
export function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// "$48", "$48.50": no cents when the amount is whole.
export function usd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export const perMonth = (amount: number): string => `${usd(amount)} / month`;

// "$48, or $39 / month on a plan" for a drink mix; "$24" for the rest.
export function priceLine(p: Product): string {
  return p.planPrice === undefined ? usd(p.price) : `${usd(p.price)}, or ${perMonth(p.planPrice)} on a plan`;
}
