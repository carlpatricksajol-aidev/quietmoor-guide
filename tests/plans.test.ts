// Unit tests for the plans: the sums the pages show, the order summary's address, and the
// plan step 9 suggests. Pure code: stand-in plans only, nothing calls a live service.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { becauseIsTied } from "@/lib/pipeline/6-check";
import { NO_PLAN_MESSAGE, recommend } from "@/lib/pipeline/9-recommend";
import { makeGuide } from "@/lib/pipeline/run";
import {
  addOnsFor,
  checkoutHref,
  firstBoxPrice,
  firstBoxSaving,
  firstBoxSeparately,
  monthlySaving,
  monthlySeparately,
  orderFor,
  parseOrder,
  PLAN_BY_ID,
  PLANS,
} from "@/lib/plans";
import { perMonth, product, PRODUCTS, usd } from "@/lib/products";
import type { RawAnswers } from "@/lib/types";

const plan = (id: string) => PLAN_BY_ID.get(id)!;
const maya = TEST_CUSTOMERS.find((c) => c.first_name === "Maya")!;
const calm: RawAnswers = { ...maya, obstacles: ["late_meals"], caffeine: "none", goal: "wake_rested" };
const advise = async (answers: RawAnswers) => {
  const g = await makeGuide(answers, { forceStandIn: true });
  return { g, rec: recommend(g.profile, g.items) };
};

test("prices: whole dollars print with no cents, a month reads as a month", () => {
  assert.equal(usd(48), "$48");
  assert.equal(usd(48.5), "$48.50");
  assert.equal(perMonth(39), "$39 / month");
  // Only the drink mixes can be had on a plan, and a plan is cheaper than buying once.
  for (const p of PRODUCTS) {
    assert.equal(p.planPrice !== undefined, p.ingestible, p.id);
    if (p.planPrice !== undefined) assert.ok(p.planPrice < p.price, p.id);
  }
});

test("plans: every saving and every 'instead of' figure comes from the catalogue", () => {
  const evening = product("evening-blend").planPrice!;
  const day = product("day-blend").planPrice!;
  const extras = product("night-notes").price + product("quiet-kit").price + product("phone-rest").price;

  // Evening is the on-plan price of Evening Blend, with nothing saved against itself.
  assert.equal(plan("evening").monthlyPrice, evening);
  assert.equal(monthlySaving(plan("evening")), 0);
  assert.equal(firstBoxPrice(plan("evening")), evening);
  assert.equal(firstBoxSaving(plan("evening")), 0);

  // Day and Evening: the two on-plan prices, less the saving the page states.
  assert.equal(monthlySeparately(plan("day-evening")), evening + day);
  assert.equal(monthlySaving(plan("day-evening")), evening + day - plan("day-evening").monthlyPrice);
  assert.equal(monthlySaving(plan("day-evening")), 6);

  // Whole Routine: the first box against a month plus the three things at their own prices.
  const whole = plan("whole-routine");
  assert.equal(firstBoxSeparately(whole), whole.monthlyPrice + extras);
  assert.equal(firstBoxSaving(whole), whole.monthlyPrice + extras - firstBoxPrice(whole));
  assert.ok(firstBoxSaving(whole) > 0);
  assert.equal(monthlySaving(whole), monthlySaving(plan("day-evening")));

  // No plan charges more than its parts.
  for (const p of PLANS) {
    assert.ok(p.monthlyPrice <= monthlySeparately(p), p.id);
    assert.ok(firstBoxPrice(p) <= firstBoxSeparately(p), p.id);
  }
});

test("plans: an order adds only real add-ons, and its totals add up", () => {
  const o = orderFor(plan("evening"), ["night-notes", "phone-rest", "day-blend", "made-up"]);
  assert.deepEqual(o.addOns.map((p) => p.id), ["night-notes", "phone-rest"]);
  assert.equal(o.firstBoxTotal, 39 + product("night-notes").price + product("phone-rest").price);
  assert.equal(o.monthly, 39);
  // Whole Routine already holds the three things, so nothing can be added twice.
  assert.deepEqual(addOnsFor(plan("whole-routine")), []);
  assert.equal(orderFor(plan("whole-routine"), ["night-notes"]).firstBoxTotal, firstBoxPrice(plan("whole-routine")));
});

test("plans: the order summary's address survives the trip, and junk is dropped", () => {
  const href = checkoutHref("day-evening", ["quiet-kit"], "97645671-e4f3-42bf-8196-710cd67f7f81");
  const q = new URLSearchParams(href.split("?")[1]);
  const o = parseOrder(q)!;
  assert.equal(o.plan.id, "day-evening");
  assert.deepEqual(o.addOns.map((p) => p.id), ["quiet-kit"]);
  assert.equal(o.firstBoxTotal, 69 + 28);
  assert.equal(parseOrder(new URLSearchParams("plan=free-forever")), null);
  assert.equal(parseOrder(new URLSearchParams("")), null);
  assert.deepEqual(parseOrder(new URLSearchParams("plan=evening&add=<script>,day-blend"))!.addOns, []);
});

test("plan advice: no afternoon or evening caffeine gives Evening", async () => {
  const { g, rec } = await advise(calm);
  assert.equal(rec.plan.kind, "plan");
  if (rec.plan.kind !== "plan") return;
  assert.equal(rec.plan.plan.id, "evening");
  assert.equal(rec.plan.reason.answerKey, "schedule");
  assert.ok(becauseIsTied({ because: rec.plan.reason.text, answerKey: rec.plan.reason.answerKey }, g.profile));
});

test("plan advice: Day Blend fitting gives Day and Evening, with the caffeine answer as the reason", async () => {
  const { g, rec } = await advise({ ...calm, caffeine: "afternoon" });
  assert.equal(rec.plan.kind, "plan");
  if (rec.plan.kind !== "plan") return;
  assert.equal(rec.plan.plan.id, "day-evening");
  assert.equal(rec.plan.reason.text, "Your last caffeine is in the afternoon, so your plan includes a daytime swap");
  assert.ok(becauseIsTied({ because: rec.plan.reason.text, answerKey: rec.plan.reason.answerKey }, g.profile));
});

test("plan advice: Day Blend and two or more of the other things give Whole Routine", async () => {
  const { g, rec } = await advise({ ...maya, obstacles: ["racing_thoughts", "phone", "noise_light"], caffeine: "evening" });
  assert.equal(rec.plan.kind, "plan");
  if (rec.plan.kind !== "plan") return;
  assert.equal(rec.plan.plan.id, "whole-routine");
  assert.ok(becauseIsTied({ because: rec.plan.reason.text, answerKey: rec.plan.reason.answerKey }, g.profile));
  // Everything recommended is already in the first box, so there is nothing to add.
  assert.deepEqual(rec.plan.extras, []);

  // Two other things without Day Blend stay on Evening, with the things offered as extras.
  const noDay = await advise({ ...maya, obstacles: ["racing_thoughts", "phone"], caffeine: "none" });
  assert.equal(noDay.rec.plan.kind, "plan");
  if (noDay.rec.plan.kind !== "plan") return;
  assert.equal(noDay.rec.plan.plan.id, "evening");
  assert.deepEqual(noDay.rec.plan.extras.map((x) => x.id).sort(), ["night-notes", "phone-rest"]);
});

test("plan advice: after any safety yes there is no plan, only the things that are not drinks", async () => {
  for (const flag of ["pregnant", "medication", "condition"] as const) {
    const { rec } = await advise({ ...maya, [flag]: true });
    assert.equal(rec.plan.kind, "none", flag);
    if (rec.plan.kind !== "none") continue;
    assert.equal(rec.plan.message, NO_PLAN_MESSAGE);
    assert.ok(rec.plan.standalone.length >= 1);
    assert.equal(rec.plan.standalone.some((x) => x.ingestible), false);
    assert.ok(rec.note);
  }
});

test("plan advice: all 20 test customers get a plan or the safety message, the same every time", async () => {
  for (const answers of TEST_CUSTOMERS) {
    const { g, rec } = await advise(answers);
    const flagged = g.profile.flags.length > 0;
    assert.equal(rec.plan.kind, flagged ? "none" : "plan", answers.first_name);
    if (rec.plan.kind === "plan") {
      assert.ok(
        becauseIsTied({ because: rec.plan.reason.text, answerKey: rec.plan.reason.answerKey }, g.profile),
        `${answers.first_name}: ${rec.plan.reason.text}`,
      );
      for (const x of rec.plan.extras) {
        assert.equal(x.ingestible, false);
        assert.equal(rec.plan.plan.firstBox.includes(x.id), false);
      }
    }
    assert.deepEqual(recommend(g.profile, g.items).plan, rec.plan);
  }
});
