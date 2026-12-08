import assert from "node:assert/strict";
import { test } from "node:test";
import { summarise } from "../lib/ceo/live";
import { afterAdsOf, periods, profitOf, STATEMENT, total, whatChanged } from "../lib/ceo/pnl";
import { buildCohorts, buildDays } from "../lib/ceo/sample";

const days = buildDays("2026-12-07");

test("the sample store is the same every time it is built", () => {
  assert.deepEqual(buildDays("2026-12-07"), days);
});

test("a new day never changes the days before it", () => {
  const longer = buildDays("2026-12-20");
  assert.deepEqual(longer.slice(0, days.length), days);
  assert.equal(longer.at(-1)!.date, "2026-12-20");
});

test("the statement adds up, line by line", () => {
  const t = total(periods(days, 30).now);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);
  near(t.net, t.gross - t.discounts - t.refunds);
  near(t.margin, t.net - t.cogs - t.shipping - t.fees);
  near(t.afterAds, t.margin - t.spend);
  near(t.profit, t.afterAds - t.fixed);
  // Walking the statement from the top lands on the same profit.
  let running = 0;
  for (const line of STATEMENT) {
    if (line.kind === "in") running += t[line.key];
    else if (line.kind === "out") running -= t[line.key];
    else near(running, t[line.key]);
  }
});

test("the days sum to the period", () => {
  const now = periods(days, 7).now;
  const t = total(now);
  assert.ok(Math.abs(t.afterAds - now.reduce((s, d) => s + afterAdsOf(d), 0)) < 0.01);
  assert.ok(Math.abs(t.profit - now.reduce((s, d) => s + profitOf(d), 0)) < 0.01);
});

test("every day is a believable day", () => {
  for (const d of days) {
    assert.ok(d.net > 0 && d.net < d.gross, d.date);
    assert.ok(d.quizDone <= d.quizStarts && d.quizStarts <= d.sessions, d.date);
    assert.ok(d.recoveredPayments <= d.failedPayments, d.date);
    assert.ok(Object.values(d.activeSubs).every((n) => n > 0), d.date);
  }
});

test("what changed gives at most three plain lines", () => {
  const notes = whatChanged(days);
  assert.ok(notes.length >= 1 && notes.length <= 3);
  for (const n of notes) assert.doesNotMatch(n.text, /[–—]|NaN|undefined/);
});

test("cohorts only show months that have passed", () => {
  const cohorts = buildCohorts(days);
  assert.equal(cohorts.at(-1)!.kept.filter((k) => k !== null).length, 1);
  for (const c of cohorts) for (const k of c.kept) assert.ok(k === null || (k > 0.4 && k < 1));
});

test("the live figures are counted, with nothing personal in them", () => {
  const checks = { rejected: [{ tipId: "a", day: 1, rule: "r", detail: "d" }], rewritten: 2, droppedGeneric: 0, backfilled: 0, swapTest: "run" as const };
  const usage = { calls: 2, promptTokens: 1, completionTokens: 1, costUsd: 0.05 };
  const now = Date.parse("2026-12-08T00:00:00Z");
  const live = summarise(
    {
      guides: [
        { createdAt: "2026-12-07T10:00:00Z", writer: "model", ms: 30000, usage, checks, goal: "fall_asleep", safetyYes: true },
        { createdAt: "2026-11-01T10:00:00Z", writer: "stand-in", ms: 5, usage: null, checks, goal: "wind_down", safetyYes: false },
      ],
      events: [
        { guideId: "g1", type: "guide_opened" },
        { guideId: "g1", type: "item_done" },
        { guideId: "g1", type: "item_done" },
        { guideId: "g1", type: "item_undone" },
      ],
    },
    now,
  );
  assert.equal(live.guides, 2);
  assert.equal(live.last7, 1);
  assert.equal(live.meanSeconds, 30);
  assert.equal(live.meanCost, 0.05);
  assert.equal(live.rejected, 2);
  assert.equal(live.rewritten, 4);
  assert.equal(live.safetyYes, 1);
  assert.equal(live.ticked, 1);
  assert.equal(live.withTick, 1);
});
