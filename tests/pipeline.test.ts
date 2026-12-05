// Unit tests for the parts that must never be left to a model. No test calls a live service:
// every guide here is made with the stand-in writer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { TIPS } from "@/lib/library/tips";
import { readQuiz } from "@/lib/pipeline/1-quiz";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { PRODUCT_LEFT_OUT, SAFETY_LINE, safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-write";
import { bannedClaim, becauseIsTied, checkDraft, codeCheck } from "@/lib/pipeline/6-check";
import { currentNight, renderGuide } from "@/lib/pipeline/7-render";
import { doneItems, tomorrowsTip } from "@/lib/pipeline/8-learn";
import { makeGuide } from "@/lib/pipeline/run";
import { emptyUsage } from "@/lib/model/openrouter";
import { underDailyCap } from "@/lib/rate-limit";
import type { Store } from "@/lib/store";
import { insideDay, parseTime } from "@/lib/time";
import type { GuideEvent, GuideItem, RawAnswers } from "@/lib/types";

const maya = TEST_CUSTOMERS[0];
const mayaProfile = buildProfile(maya);

function setup(answers: RawAnswers) {
  const profile = buildProfile(answers);
  const safety = safetyGate(profile, TIPS);
  const candidates = selectCandidates(profile, safety.allowed);
  return { profile, safety, candidates, allowed: new Set(candidates.map((c) => c.tip.id)) };
}

const line = (over: Partial<Omit<GuideItem, "id">> = {}): Omit<GuideItem, "id"> => ({
  day: 1,
  tipId: "worry-list",
  what: "Write the worry list",
  when: "20:30",
  how: "Take five minutes with pen and paper.",
  because: "You picked racing thoughts as something that keeps you up",
  answerKey: "obstacles",
  ...over,
});

// ---- Step 1 ----

test("quiz: a complete answer set is accepted, a thin one is refused with reasons", () => {
  assert.equal(readQuiz(maya).ok, true);
  const bad = readQuiz({ first_name: "X", goal: "fly", bad_day: "bad" });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.ok(bad.errors.length >= 4);
});

// ---- Step 3: safety gate ----

test("safety gate: no flags removes nothing and adds no lines", () => {
  const r = safetyGate(mayaProfile, TIPS);
  assert.equal(r.removed.length, 0);
  assert.deepEqual(r.lines, []);
});

test("safety gate: a pregnant customer never gets the product or any step marked unsafe", () => {
  const { safety, candidates } = setup({ ...maya, pregnant: true });
  assert.ok(safety.removed.some((t) => t.product));
  assert.ok(safety.lines.includes(SAFETY_LINE.pregnant));
  assert.ok(safety.lines.includes(PRODUCT_LEFT_OUT));
  for (const c of candidates) {
    assert.ok(!c.tip.unsafeFor?.includes("pregnant"), `${c.tip.id} got through`);
    assert.ok(!c.tip.product);
  }
});

test("safety gate: every flag takes the product out, and each adds its own fixed line", () => {
  for (const flag of ["pregnant", "medication", "condition"] as const) {
    const { safety } = setup({ ...maya, [flag]: true });
    assert.ok(safety.removed.some((t) => t.id === "evening-blend"), flag);
    assert.ok(safety.lines.includes(SAFETY_LINE[flag]), flag);
  }
});

test("safety gate: a line that brings a removed step back is rejected in step 6", () => {
  const { profile, allowed } = setup({ ...maya, medication: true });
  const fail = codeCheck(
    line({
      tipId: "evening-blend",
      what: "Mix your Evening Blend",
      how: "Mix one serving as the label says.",
      when: "21:45",
    }),
    profile,
    allowed,
  );
  assert.equal(fail?.rule, "step_not_selected");
});

test("safety gate: a finished guide for a flagged customer holds no removed step", async () => {
  const g = await makeGuide({ ...maya, pregnant: true, condition: true }, { forceStandIn: true });
  const removed = new Set(g.removedTipIds);
  assert.ok(removed.size > 0);
  assert.ok(g.items.every((i) => !removed.has(i.tipId)));
  assert.ok(g.safetyLines.length >= 3);
});

// ---- Step 4: selection ----

test("selection: steps follow the answers", () => {
  const ids = setup(maya).candidates.map((c) => c.tip.id);
  assert.ok(ids.includes("worry-list")); // racing thoughts + work stress
  assert.ok(ids.includes("caffeine-cutoff")); // caffeine in the afternoon
  assert.ok(!ids.includes("shift-blackout")); // only for night shifts
  assert.ok(!ids.includes("slow-breathing")); // she already tried meditation
});

test("selection: nobody who drinks no caffeine is told to cut it", () => {
  const nadia = TEST_CUSTOMERS.find((c) => c.first_name === "Nadia")!;
  const ids = setup(nadia).candidates.map((c) => c.tip.id);
  assert.ok(!ids.includes("caffeine-cutoff"));
  assert.ok(!ids.includes("decaf-swap"));
});

test("selection: night-shift steps go to night-shift workers, with times inside their day", () => {
  const marcus = TEST_CUSTOMERS.find((c) => c.first_name === "Marcus")!;
  const { candidates, profile } = setup(marcus);
  assert.ok(candidates.some((c) => c.tip.id === "shift-blackout"));
  for (const c of candidates) assert.ok(insideDay(c.when, profile.wake, profile.bed), c.tip.id);
});

test("selection: every customer gets steps for the day, the evening and the night, at most 14", () => {
  for (const a of TEST_CUSTOMERS) {
    const { candidates } = setup(a);
    assert.ok(candidates.length >= 6 && candidates.length <= 14, `${a.first_name}: ${candidates.length}`);
    const slots = new Set(candidates.map((c) => c.tip.slot));
    assert.ok(slots.has("morning") || slots.has("afternoon"), a.first_name);
    assert.ok(slots.has("bedtime") || slots.has("night"), a.first_name);
  }
});

test("selection: two different customers get different sets", () => {
  const a = setup(TEST_CUSTOMERS[0]).candidates.map((c) => c.tip.id).sort().join();
  const b = setup(TEST_CUSTOMERS[5]).candidates.map((c) => c.tip.id).sort().join();
  assert.notEqual(a, b);
});

// ---- Step 6: code checks ----

test("checks: a time or number the writer made up is rejected, the customer's own are kept", () => {
  const { profile, allowed, candidates } = setup(maya);
  const check = (over: Parameters<typeof line>[0]) => codeCheck(line(over), profile, allowed, candidates);
  // The step's own text and the clock time step 4 gave it.
  assert.equal(check({ how: "At 8:30 pm, take five minutes with pen and paper." }), null);
  // The customer's own times, with or without am/pm.
  assert.equal(check({ how: "Take five minutes before lights out at 10:30." }), null);
  // A time from nowhere, a number from nowhere, a number written as a word.
  assert.equal(check({ how: "At 7:15 pm, take five minutes with pen and paper." })?.rule, "number_not_approved");
  assert.equal(check({ how: "Take 20 minutes with pen and paper." })?.rule, "number_not_approved");
  assert.equal(check({ how: "Take twenty minutes with pen and paper." })?.rule, "number_not_approved");
});

test("checks: every stand-in line passes the number rule for all 20 test customers", () => {
  for (const answers of TEST_CUSTOMERS) {
    const { profile, allowed, candidates } = setup(answers);
    for (const day of standInDraft(profile, candidates).days) {
      for (const item of day.items) {
        assert.equal(codeCheck({ ...item, day: day.day }, profile, allowed, candidates), null, `${profile.firstName} ${item.tipId}`);
      }
    }
  }
});

test("checks: a line the rules throw out comes back in the approved wording, and the product is there every night", async () => {
  const { profile, candidates } = setup(maya);
  const draft = standInDraft(profile, candidates);
  // Break the product line on night 2 and remove it from night 5 altogether.
  const product = candidates.find((c) => c.tip.product)!.tip.id;
  draft.days[1].items = draft.days[1].items.map((i) => (i.tipId === product ? { ...i, how: "Take 300 mg at 9 pm." } : i));
  draft.days[4].items = draft.days[4].items.filter((i) => i.tipId !== product);
  const { lines, report } = await checkDraft({ draft, profile, candidates, useModel: false, usage: emptyUsage() });
  assert.equal(report.rejected.length, 1);
  for (let d = 1; d <= 7; d++) {
    const mine = lines.filter((l) => l.day === d && l.tipId === product);
    assert.equal(mine.length, 1, `night ${d}`);
    assert.doesNotMatch(mine[0].how, /300 mg/);
  }
});

test("checks: a line with no because is rejected", () => {
  const { profile, allowed } = setup(maya);
  assert.equal(codeCheck(line({ because: "" }), profile, allowed)?.rule, "because_not_tied");
});

test("checks: a generic because that names none of their answers is rejected", () => {
  const { profile, allowed } = setup(maya);
  const generic = line({ because: "Good sleep habits help everyone feel better" });
  assert.equal(becauseIsTied(generic, profile), false);
  assert.equal(codeCheck(generic, profile, allowed)?.rule, "because_not_tied");
});

test("checks: a because that points at the wrong answer is rejected", () => {
  const { profile, allowed } = setup(maya);
  // Maya never picked "your phone in bed".
  const wrong = line({ because: "You picked your phone in bed as something that keeps you up" });
  assert.equal(codeCheck(wrong, profile, allowed)?.rule, "because_not_tied");
});

test("checks: a because that quotes their own words passes", () => {
  const { profile, allowed } = setup(maya);
  const quoted = line({
    because: 'You said you lie there "replaying every email I sent"',
    answerKey: "bad_day",
  });
  assert.equal(codeCheck(quoted, profile, allowed), null);
});

test("checks: a banned claim is rejected", () => {
  const { profile, allowed } = setup(maya);
  assert.equal(codeCheck(line({ how: "This cures insomnia in a week." }), profile, allowed)?.rule, "banned_claim");
  assert.equal(codeCheck(line({ what: "Treat your sleep problem" }), profile, allowed)?.rule, "banned_claim");
  assert.equal(codeCheck(line({ how: "Take 300 mg an hour before bed." }), profile, allowed)?.rule, "banned_claim");
  assert.equal(bannedClaim("Mix one serving as the label says and drink it warm"), null);
  assert.equal(bannedClaim("Set a 20 minute timer for your health"), null);
});

test("checks: the customer's own quoted words do not count as a claim, a faked quote does", () => {
  const answers = { ...maya, why_bought: "I hoped it would cure my bad nights for good." };
  const { profile, allowed } = setup(answers);
  const own = line({
    because: 'You bought it because, in your words, "I hoped it would cure my bad nights for good."',
    answerKey: "why_bought",
  });
  assert.equal(codeCheck(own, profile, allowed), null);
  const fake = line({
    because: 'You want to fall asleep faster, and "this blend cures sleeplessness"',
    answerKey: "goal",
  });
  assert.equal(codeCheck(fake, profile, allowed)?.rule, "banned_claim");
});

test("checks: a time outside their day is rejected", () => {
  const { profile, allowed } = setup(maya); // up 6:30 am, lights out 10:30 pm
  assert.equal(codeCheck(line({ when: "03:00" }), profile, allowed)?.rule, "time_outside_day");
  assert.equal(codeCheck(line({ when: "25:00" }), profile, allowed)?.rule, "time_outside_day");
  assert.equal(codeCheck(line({ when: "22:30" }), profile, allowed), null);
});

test("checks: a step that was not selected is rejected", () => {
  const { profile, allowed } = setup(maya);
  assert.equal(codeCheck(line({ tipId: "made-up-step" }), profile, allowed)?.rule, "step_not_selected");
});

test("checks: bad lines are removed from a draft and the day is refilled from the library", async () => {
  const { profile, candidates } = setup(maya);
  const draft = standInDraft(profile, candidates);
  draft.days[0].items = [
    line({ because: "Sleep matters" }),
    line({ how: "It heals your nervous system." }),
  ].map(({ day: _day, ...rest }) => rest);
  const { lines, report } = await checkDraft({
    draft,
    profile,
    candidates,
    useModel: false,
    usage: emptyUsage(),
  });
  assert.equal(report.rejected.length, 2);
  assert.equal(report.swapTest, "skipped (no model key)");
  assert.ok(report.backfilled >= 3);
  assert.ok(lines.filter((l) => l.day === 1).length >= 3);
});

// ---- The stand-in writer, end to end ----

test("stand-in guides: all 20 test customers get 7 days that pass every code rule", async () => {
  for (const answers of TEST_CUSTOMERS) {
    const g = await makeGuide(answers, { forceStandIn: true });
    assert.equal(g.writer, "stand-in");
    assert.equal(g.usage, null);
    assert.equal(g.checks.rejected.length, 0, `${answers.first_name}: ${JSON.stringify(g.checks.rejected[0])}`);
    for (let d = 1; d <= 7; d++) {
      assert.ok(g.items.filter((i) => i.day === d).length >= 3, `${answers.first_name} day ${d}`);
    }
    for (const i of g.items) {
      const t = parseTime(i.when);
      assert.ok(t !== null && insideDay(t, g.profile.wake, g.profile.bed));
      assert.ok(becauseIsTied(i, g.profile), `${answers.first_name}: ${i.because}`);
    }
    assert.ok(g.intro.includes(answers.bad_day.slice(0, 20)));
  }
});

// ---- Step 8 ----

test("learn: ticks and un-ticks resolve to the latest state, and tomorrow's tip moves on", async () => {
  const g = await makeGuide(maya, { forceStandIn: true });
  const day1 = g.items.filter((i) => i.day === 1);
  const ev = (itemId: string, type: GuideEvent["type"], at: number): GuideEvent => ({
    id: `e${at}`,
    guideId: g.id,
    itemId,
    type,
    createdAt: new Date(at * 1000).toISOString(),
  });
  assert.equal(tomorrowsTip(g, new Set())?.day, 1);
  const events = [ev(day1[0].id, "item_done", 1), ev(day1[1].id, "item_done", 2), ev(day1[1].id, "item_undone", 3)];
  const done = doneItems(events);
  assert.deepEqual([...done], [day1[0].id]);
  assert.equal(tomorrowsTip(g, done)?.day, 2);
});

// ---- The spending limit ----

test("daily cap: closed once the store holds the day's allowance, and it asks only about today", async () => {
  let asked = "";
  const storeWith = (n: number) =>
    ({
      countGuidesSince: async (iso: string, upTo: number) => {
        asked = iso;
        return Math.min(n, upTo);
      },
    }) as unknown as Store;
  const noon = Date.parse("2026-12-08T12:00:00.000Z");
  assert.equal(await underDailyCap(storeWith(0), noon), true);
  assert.equal(await underDailyCap(storeWith(59), noon), true);
  assert.equal(await underDailyCap(storeWith(60), noon), false);
  assert.equal(await underDailyCap(storeWith(5000), noon), false);
  assert.equal(asked, "2026-12-08T00:00:00.000Z");
});

// ---- Step 7: what the page is told ----

test("render: the current night is the first with a step not done, and the last when all are done", async () => {
  const g = await makeGuide(maya, { forceStandIn: true });
  const none = renderGuide(g, new Set());
  assert.equal(none.currentNight, 1);
  const nightOne = new Set(g.items.filter((i) => i.day === 1).map((i) => i.id));
  assert.equal(renderGuide(g, nightOne).currentNight, 2);
  const all = new Set(g.items.map((i) => i.id));
  assert.equal(renderGuide(g, all).currentNight, 7);
  assert.equal(currentNight([]), 1);
});

test("render: product lines are marked, and a guide the safety gate changed has no product to show", async () => {
  const withProduct = renderGuide(await makeGuide(maya, { forceStandIn: true }), new Set());
  assert.equal(withProduct.hasProduct, true);
  const kinds = withProduct.days.flatMap((d) => d.lines.map((l) => l.kind));
  assert.equal(kinds.filter((k) => k === "product").length, 7);
  const gated = renderGuide(await makeGuide({ ...maya, medication: true }, { forceStandIn: true }), new Set());
  assert.equal(gated.hasProduct, false);
  assert.equal(gated.days.flatMap((d) => d.lines).some((l) => l.kind === "product"), false);
});
