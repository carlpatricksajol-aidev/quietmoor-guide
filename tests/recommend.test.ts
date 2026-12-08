// Unit tests for step 9, the product recommendations. Pure code: every plan here is made
// with the stand-in writer, and nothing calls a live service.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { becauseIsTied } from "@/lib/pipeline/6-check";
import { goesWith, MAX_RECOMMENDED, recommend, whereInPlan, type Recommendations } from "@/lib/pipeline/9-recommend";
import { makeGuide } from "@/lib/pipeline/run";
import { PRODUCTS } from "@/lib/products";
import type { RawAnswers, StoredGuide } from "@/lib/types";

const byName = (name: string) => TEST_CUSTOMERS.find((c) => c.first_name === name)!;
const plan = (answers: RawAnswers) => makeGuide(answers, { forceStandIn: true });
const recFor = (g: StoredGuide) => recommend(g.profile, g.items);
const ids = (r: Recommendations) => r.picks.map((x) => x.product.id);

// A customer with one thing changed at a time, so each rule can be tested on its own.
const maya = byName("Maya");
const calm: RawAnswers = { ...maya, obstacles: ["late_meals"], caffeine: "none", goal: "wake_rested" };

test("recommend: the phone in bed points to Phone Rest", async () => {
  const r = recFor(await plan({ ...calm, obstacles: ["phone"] }));
  assert.ok(ids(r).includes("phone-rest"));
  const pick = r.picks.find((x) => x.product.id === "phone-rest")!;
  assert.match(pick.reason.text, /your phone in bed/);
  assert.equal(ids(recFor(await plan(calm))).includes("phone-rest"), false);
});

test("recommend: afternoon or evening caffeine points to Day Blend, morning caffeine does not", async () => {
  for (const caffeine of ["afternoon", "evening"] as const) {
    const r = recFor(await plan({ ...calm, caffeine }));
    assert.ok(ids(r).includes("day-blend"), caffeine);
    assert.equal(r.picks.find((x) => x.product.id === "day-blend")!.reason.answerKey, "caffeine");
  }
  assert.equal(ids(recFor(await plan({ ...calm, caffeine: "morning" }))).includes("day-blend"), false);
});

test("recommend: racing thoughts or stress about work point to Night Notes", async () => {
  for (const o of ["racing_thoughts", "work_stress"] as const) {
    const r = recFor(await plan({ ...calm, obstacles: [o] }));
    assert.ok(ids(r).includes("night-notes"), o);
  }
});

test("recommend: noise or light, or night shifts, point to Quiet Kit", async () => {
  assert.ok(ids(recFor(await plan({ ...calm, obstacles: ["noise_light"] }))).includes("quiet-kit"));
  assert.ok(ids(recFor(await plan(byName("Marcus")))).includes("quiet-kit")); // night shifts
});

test("recommend: any safety yes takes out everything you eat or drink, and the note says what", async () => {
  for (const flag of ["pregnant", "medication", "condition"] as const) {
    const r = recFor(await plan({ ...maya, [flag]: true }));
    assert.equal(r.picks.some((x) => x.product.ingestible), false, flag);
    assert.ok(r.picks.length >= 1, flag);
    // Maya has afternoon caffeine, so Day Blend had a basis and is named with Evening Blend.
    assert.equal(r.note, "Evening Blend and Day Blend are left out until you have talked to your doctor.");
  }
  // Only what was really taken out is named.
  const noDay = recFor(await plan({ ...calm, obstacles: ["noise_light"], pregnant: true }));
  assert.equal(noDay.note, "Evening Blend is left out until you have talked to your doctor.");
  assert.equal(recFor(await plan(maya)).note, null);
});

test("recommend: Evening Blend leads when it is in the plan, with their own words as the reason", async () => {
  const r = recFor(await plan(maya));
  assert.equal(r.picks[0].product.id, "evening-blend");
  assert.equal(r.picks[0].lead, true);
  assert.equal(r.picks[0].reason.answerKey, "why_bought");
  assert.ok(r.picks[0].reason.text.includes(maya.why_bought));
  assert.equal(r.picks.filter((x) => x.lead).length, 1);
  // It is in the plan every night, at one time.
  assert.deepEqual(whereInPlan(r.picks[0].uses), [
    { tipId: "evening-blend", what: "Mix your Evening Blend", where: "Every night at 9:45 pm" },
  ]);
});

test("recommend: all 20 test customers get one to three picks, each with a reason tied to an answer", async () => {
  for (const answers of TEST_CUSTOMERS) {
    const g = await plan(answers);
    const r = recFor(g);
    assert.ok(r.picks.length >= 1 && r.picks.length <= MAX_RECOMMENDED, answers.first_name);
    assert.equal(new Set(ids(r)).size, r.picks.length, answers.first_name);
    for (const pick of r.picks) {
      assert.ok(
        becauseIsTied({ because: pick.reason.text, answerKey: pick.reason.answerKey }, g.profile),
        `${answers.first_name} ${pick.product.id}: ${pick.reason.text}`,
      );
      // Every use is a real line of this plan, for a step the product goes with.
      for (const u of pick.uses) {
        assert.ok(pick.product.tips.includes(u.tipId));
        assert.ok(g.items.some((i) => i.id === u.itemId && i.day === u.day));
      }
    }
    if (g.profile.flags.length) assert.equal(r.picks.some((x) => x.product.ingestible), false);
  }
});

test("recommend: the same guide gives the same picks, and never more than three", async () => {
  // Someone every product could fit.
  const all: RawAnswers = {
    ...maya,
    obstacles: ["racing_thoughts", "phone", "late_caffeine", "noise_light", "work_stress"],
    caffeine: "evening",
  };
  const g = await plan(all);
  const first = recFor(g);
  assert.equal(first.picks.length, MAX_RECOMMENDED);
  assert.deepEqual(recFor(g), first);
  // The order the lines arrive in does not matter.
  assert.deepEqual(recommend(g.profile, [...g.items].reverse()), first);
});

test("recommend: steps are tagged only for products that were picked, never the product's own step", async () => {
  const r = recFor(await plan(maya));
  const tags = goesWith(r);
  assert.equal(tags["evening-blend"], undefined);
  for (const [tipId, name] of Object.entries(tags)) {
    const product = PRODUCTS.find((p) => p.name === name)!;
    assert.ok(product.tips.includes(tipId));
    assert.ok(r.picks.some((x) => x.product.id === product.id));
  }
  assert.equal(tags["worry-list"], "Night Notes");
});

test("recommend: where a product sits in the plan reads as nights and a time", () => {
  const use = (day: number, tipId: string, time: string) => ({ itemId: null, tipId, day, time, what: tipId });
  assert.deepEqual(
    whereInPlan([use(1, "worry-list", "8:30 pm"), use(6, "worry-list", "8:30 pm"), use(2, "notepad-night", "In the night")]),
    [
      { tipId: "worry-list", what: "worry-list", where: "Nights 1 and 6 at 8:30 pm" },
      { tipId: "notepad-night", what: "notepad-night", where: "Night 2, in the night" },
    ],
  );
  assert.equal(
    whereInPlan([1, 3, 5].map((d) => use(d, "screens-off", "10:00 pm")))[0].where,
    "Nights 1, 3 and 5 at 10:00 pm",
  );
});
