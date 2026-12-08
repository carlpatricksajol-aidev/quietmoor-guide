// Unit tests for what the landing page shows as worked examples: every figure and every
// line on it comes out of the real code, so these tests pin that down. No live service.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { TIP_BY_ID } from "@/lib/library/tips";
import { perNight, planContents, PLANS } from "@/lib/plans";
import { product, PRODUCTS } from "@/lib/products";
import { planCount, problems, rangeSlides, SHOWCASE, showcaseSlides, standInPlan } from "@/lib/showcase";

test("showcase: four made-up customers, each shown through one of their own answers", () => {
  const slides = showcaseSlides();
  assert.equal(slides.length, SHOWCASE.length);
  assert.equal(new Set(slides.map((s) => s.tab)).size, slides.length);
  for (const s of slides) {
    const answers = TEST_CUSTOMERS.find((c) => c.first_name === s.name)!;
    assert.equal(s.quote, answers.bad_day, `${s.name}: the quote is their own sentence`);
    assert.ok(s.rows.length >= 3 && s.rows.length <= 4, `${s.name}: three or four steps on night 1`);
    for (const row of s.rows) assert.ok(TIP_BY_ID.has(row.tipId), `${s.name}: ${row.tipId} is an approved step`);
    // The ring on the phone counts the steps of that customer's whole stand-in week.
    const week = standInPlan(answers).draft.days.reduce((n, d) => n + d.items.length, 0);
    assert.equal(s.total, week, `${s.name}: the step count is the plan's own`);
    assert.ok(s.total >= 7 * 3, `${s.name}: at least three steps a night`);
    // No safety yes in the carousel: every example has a drink plan and no left-out note.
    assert.equal(s.note, null);
    assert.ok(s.plan, `${s.name}: a plan is named`);
    // The match is exactly what step 9 returns for that customer.
    const recs = standInPlan(answers).recs;
    assert.deepEqual(
      s.picks.map((p) => p.id),
      recs.picks.map((r) => r.product.id),
    );
    assert.equal(s.plan!.id, recs.plan.kind === "plan" ? recs.plan.plan.id : null);
  }
});

test("showcase: the plan price line is built from the plan's own figures", () => {
  const slides = showcaseSlides();
  for (const s of slides) {
    const plan = PLANS.find((p) => p.id === s.plan!.id)!;
    assert.ok(s.plan!.price.includes(`$${plan.monthlyPrice} / month`));
    if (plan.firstBoxPrice !== undefined) assert.ok(s.plan!.price.startsWith(`$${plan.firstBoxPrice} first box`));
  }
});

test("plan count: every test customer is counted once, and a tie pushes no plan forward", () => {
  const c = planCount();
  const total = c.counts.evening + c.counts["day-evening"] + c.counts["whole-routine"] + c.none;
  assert.equal(total, TEST_CUSTOMERS.length);
  const best = Math.max(...Object.values(c.counts));
  const leaders = Object.values(c.counts).filter((n) => n === best).length;
  if (leaders > 1) assert.equal(c.top, null);
  else assert.equal(c.counts[c.top!], best);
  // Same answers in, same count out.
  assert.deepEqual(planCount(), c);
});

test("problems: each card pairs an answer with an approved step the library lists for it", () => {
  const cards = problems();
  assert.equal(cards.length, 6);
  for (const card of cards) {
    const tip = TIP_BY_ID.get(card.tipId)!;
    assert.ok(tip.obstacles?.includes(card.obstacle));
    assert.equal(card.step, tip.title);
  }
});

test("range slides: one per product, with prices and steps taken from the catalogue", () => {
  const slides = rangeSlides();
  assert.deepEqual(
    slides.map((s) => s.id),
    PRODUCTS.map((p) => p.id),
  );
  for (const s of slides) {
    const p = product(s.id);
    assert.equal(s.once, `$${p.price} once`);
    assert.equal(s.onPlan, p.planPrice === undefined ? null : `$${p.planPrice} / month on a plan`);
    assert.ok(s.chips.includes(p.size));
    assert.ok(s.steps.length >= 1 && s.steps.length <= 2);
    for (const title of s.steps) assert.ok(p.tips.some((id) => TIP_BY_ID.get(id)?.title === title));
    assert.ok(s.pickedWhen.length > 0);
  }
});

test("plans: the per-night figure and the contents list are worked out, not typed", () => {
  for (const plan of PLANS) {
    assert.equal(perNight(plan), Math.round((plan.monthlyPrice / 30) * 100) / 100);
    const lines = planContents(plan);
    for (const id of plan.monthly) {
      assert.ok(lines.includes(`${product(id).size} of ${product(id).name} each month`));
    }
    for (const id of plan.firstBox) assert.ok(lines.some((l) => l.includes(product(id).name) && l.endsWith("in your first box")));
    assert.equal(lines.at(-1), "Your 7-night plan");
  }
  assert.equal(perNight(PLANS[0]), 1.3);
});
