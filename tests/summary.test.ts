// The quiz's "Your plan so far" card and the result page's tiles: pure helpers, no services.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { renderGuide } from "@/lib/pipeline/7-render";
import { recommend } from "@/lib/pipeline/9-recommend";
import { makeGuide } from "@/lib/pipeline/run";
import {
  answeredCount,
  firstSentence,
  planSoFar,
  restAfterFirstSentence,
  resultTiles,
  trimWords,
  type QuizDraft,
} from "@/lib/summary";

const EMPTY: QuizDraft = {
  first_name: "",
  goal: "",
  bad_day: "",
  wake_time: "07:00",
  bed_time: "23:00",
  work: "",
  work_end: "17:30",
  obstacles: [],
  tried: [],
  caffeine: "",
  diet: [],
  why_bought: "",
  pregnant: null,
  medication: null,
  condition: null,
};

test("plan so far: an empty quiz has seven empty rows and nothing answered", () => {
  const rows = planSoFar(EMPTY, 0);
  assert.deepEqual(
    rows.map((r) => r.label),
    ["For", "Goal", "Your day", "Keeps you up", "Tried", "Caffeine", "Safety"],
  );
  assert.ok(rows.every((r) => !r.filled && r.values.length === 0));
  assert.equal(answeredCount(EMPTY, 0), 0);
});

test("plan so far: rows fill with the customer's own answers, in the quiz's labels", () => {
  const f: QuizDraft = {
    ...EMPTY,
    first_name: " Maya ",
    goal: "fall_asleep",
    bad_day: "I lie there replaying every email I sent and it is 1 am before I notice.",
    wake_time: "06:30",
    bed_time: "22:30",
    work: "day",
    obstacles: ["racing_thoughts", "work_stress"],
  };
  const rows = planSoFar(f, 4);
  const by = (key: string) => rows.find((r) => r.key === key)!;
  assert.deepEqual(by("first_name").values, ["Maya"]);
  assert.deepEqual(by("goal").values, ["Fall asleep faster"]);
  assert.deepEqual(by("schedule").values, ["Up 6:30 am", "Lights out 10:30 pm"]);
  assert.deepEqual(by("obstacles").values, ["Racing thoughts", "Stress about work"]);
  assert.equal(by("bad_day").label, "In your words");
  assert.ok(by("bad_day").values[0].length <= 63);
  assert.ok(by("bad_day").values[0].endsWith("..."));
  assert.equal(by("tried").filled, false);
  assert.equal(answeredCount(f, 4), 5);
});

test("plan so far: the day counts only once work is picked or the screen is passed", () => {
  assert.equal(planSoFar(EMPTY, 3).find((r) => r.key === "schedule")!.filled, false);
  assert.equal(planSoFar(EMPTY, 4).find((r) => r.key === "schedule")!.filled, true);
  assert.equal(planSoFar({ ...EMPTY, work: "home" }, 3).find((r) => r.key === "schedule")!.filled, true);
});

test("plan so far: safety says how the plan will treat them, never the detail", () => {
  const clear = planSoFar({ ...EMPTY, pregnant: false, medication: false, condition: false }, 9);
  assert.deepEqual(clear.find((r) => r.key === "safety")!.values, ["All clear"]);
  const careful = planSoFar({ ...EMPTY, pregnant: false, medication: true, condition: false }, 9);
  const text = careful.find((r) => r.key === "safety")!.values.join(" ");
  assert.equal(text, "We will be careful");
  assert.doesNotMatch(text, /medic|pregnan|condition/i);
  assert.equal(planSoFar({ ...EMPTY, pregnant: false }, 9).find((r) => r.key === "safety")!.filled, false);
});

test("trimWords cuts at a word and firstSentence keeps one sentence", () => {
  assert.equal(trimWords("short one"), "short one");
  assert.equal(trimWords("one two three four five six", 12), "one two...");
  assert.equal(firstSentence('Maya, you said "I lie awake." This week moves it. More.'), 'Maya, you said "I lie awake."');
  assert.equal(restAfterFirstSentence("Do this at 9:00 pm. Then close the notebook."), "Then close the notebook.");
  assert.equal(firstSentence("No full stop here"), "No full stop here");
  assert.equal(restAfterFirstSentence("No full stop here"), "");
});

test("result tiles: tonight, the match and the plan, for every test customer", async () => {
  for (const answers of TEST_CUSTOMERS) {
    const g = await makeGuide(answers, { forceStandIn: true });
    const view = renderGuide(g, new Set());
    const recs = recommend(g.profile, g.items);
    const tonight = view.days.find((d) => d.day === view.currentNight) ?? null;
    const tiles = resultTiles(tonight, recs);
    const tile = (k: string) => tiles.find((t) => t.key === k);
    assert.match(tile("tonight")!.text, /^\d+ steps?(, first at \d{1,2}:\d{2} (am|pm))?$/);
    if (recs.picks.length) assert.ok(tile("match")!.text.startsWith(recs.picks[0].product.name));
    if (recs.plan.kind === "plan") assert.match(tile("plan")!.text, /, \$\d+ \/ month$/);
    else assert.equal(tile("plan")!.text, "No drink plan for now");
  }
});

test("result tiles: when every step is done the tonight tile says so", () => {
  const recs = { picks: [], note: null, plan: { kind: "none", message: "", standalone: [] } } as never;
  assert.equal(resultTiles(null, recs)[0].text, "Every step is done");
});
