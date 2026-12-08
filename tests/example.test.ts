// Unit tests for the landing page's example night and the hand-off to the quiz.
// Pure code: nothing here calls a live service.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { exampleNight, LIGHTS_OUT } from "@/lib/example";
import { TIPS } from "@/lib/library/tips";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-write";
import { parsePrefill, prefillQuery } from "@/lib/prefill";
import { sinceWake } from "@/lib/time";
import type { Obstacle } from "@/lib/types";

const maya = TEST_CUSTOMERS[0];

test("prefill: values survive the trip to the quiz, and junk in the address is dropped", () => {
  const obstacles: Obstacle[] = ["racing_thoughts", "work_stress"];
  const q = prefillQuery({ wake: 390, bed: 1350, workEnd: 1050, obstacles });
  assert.deepEqual(parsePrefill(q), { wake: 390, bed: 1350, workEnd: 1050, obstacles });
  // The hero sends only the goal; a made-up goal is dropped.
  assert.deepEqual(parsePrefill(prefillQuery({ goal: "wind_down" })), { goal: "wind_down" });
  assert.equal(parsePrefill("want=fly"), null);
  // The example sends only the lights-out time.
  assert.equal(prefillQuery({ bed: 1380 }), "out=23%3A00");
  assert.deepEqual(parsePrefill(prefillQuery({ bed: 0 })), { bed: 0 });
  assert.equal(parsePrefill(""), null);
  assert.equal(parsePrefill("up=25:00&out=soon&keeps=<script>,nope"), null);
  assert.deepEqual(parsePrefill("up=07:00&keeps=phone,phone,made_up"), { wake: 420, obstacles: ["phone"] });
});

test("example: it is night 1 of the real pipeline's plan for the first test customer", () => {
  const profile = buildProfile(maya);
  const candidates = selectCandidates(profile, safetyGate(profile, TIPS).allowed);
  const real = standInDraft(profile, candidates).days[0].items;
  const night = exampleNight(maya);
  assert.deepEqual(night.map((l) => l.tipId).sort(), real.map((i) => i.tipId).sort());
  for (const l of night) {
    const item = real.find((i) => i.tipId === l.tipId)!;
    assert.equal(l.what, item.what);
    assert.equal(l.because, item.because);
  }
  // Lines come out in the order of her day.
  const along = night.map((l) => sinceWake(l.when, profile.wake));
  assert.deepEqual([...along].sort((a, b) => a - b), along);
});

test("example: another lights-out time re-times the night, the product step with it", () => {
  const at = (bed: number) => exampleNight(maya, bed).find((l) => l.product)?.time;
  assert.equal(at(22 * 60 + 30), "9:45 pm");
  assert.equal(at(23 * 60 + 30), "10:45 pm");
  assert.equal(at(0), "11:15 pm");
  for (const bed of LIGHTS_OUT) {
    const night = exampleNight(maya, bed);
    assert.ok(night.length >= 3, `lights out ${bed}`);
    assert.ok(night.some((l) => l.product), `lights out ${bed}`);
  }
  // Her own answer is the default.
  assert.deepEqual(exampleNight(maya, 22 * 60 + 30), exampleNight(maya));
});
