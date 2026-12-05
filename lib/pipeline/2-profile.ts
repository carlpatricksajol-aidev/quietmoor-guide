// Step 2. Profile: turn the answers into one typed record the later steps read.
// The customer's own sentences are kept word for word, because the guide quotes them.
import {
  CAFFEINE_LABEL,
  DIET_LABEL,
  GOAL_LABEL,
  OBSTACLE_LABEL,
  TRIED_LABEL,
  WORK_LABEL,
} from "@/lib/quiz/questions";
import { parseTime, to12 } from "@/lib/time";
import type { AnswerKey, Profile, RawAnswers, SafetyFlag } from "@/lib/types";

export function buildProfile(a: RawAnswers): Profile {
  const flags: SafetyFlag[] = [];
  if (a.pregnant) flags.push("pregnant");
  if (a.medication) flags.push("medication");
  if (a.condition) flags.push("condition");

  const name = a.first_name.trim();
  return {
    firstName: name.charAt(0).toUpperCase() + name.slice(1),
    goal: a.goal,
    badDay: a.bad_day,
    whyBought: a.why_bought,
    wake: parseTime(a.wake_time) ?? 420,
    bed: parseTime(a.bed_time) ?? 1380,
    work: a.work,
    workEnd: a.work_end ? parseTime(a.work_end) : null,
    obstacles: a.obstacles,
    tried: a.tried,
    caffeine: a.caffeine,
    diet: a.diet,
    flags,
  };
}

const STOP = new Set(
  "a an and are as at be but by for from have i if in is it me my of on or so that the then to up was we with you your".split(
    " ",
  ),
);

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

// Two- and three-word runs of the customer's own sentence, skipping runs made only of filler words.
function runs(s: string): string[] {
  const w = words(s);
  const out: string[] = [];
  for (const n of [3, 2]) {
    for (let i = 0; i + n <= w.length; i++) {
      const part = w.slice(i, i + n);
      if (part.some((x) => !STOP.has(x) && x.length > 2)) out.push(part.join(" "));
    }
  }
  return out;
}

// What a `because` line must contain to count as tied to that answer.
// Used by the checks in step 6: a reason that names none of these is treated as generic.
export function evidenceFor(p: Profile, key: AnswerKey): string[] {
  switch (key) {
    case "goal":
      return [GOAL_LABEL[p.goal]];
    case "bad_day":
      return runs(p.badDay);
    case "why_bought":
      return runs(p.whyBought);
    case "schedule": {
      const out = [to12(p.wake), to12(p.bed), WORK_LABEL[p.work]];
      if (p.workEnd !== null) out.push(to12(p.workEnd));
      return out;
    }
    case "obstacles":
      return p.obstacles.map((o) => OBSTACLE_LABEL[o]);
    case "tried":
      return p.tried.map((t) => TRIED_LABEL[t]);
    case "caffeine":
      return [CAFFEINE_LABEL[p.caffeine]];
    case "diet":
      return p.diet.map((d) => DIET_LABEL[d]);
  }
}

export function normalise(s: string): string {
  return words(s).join(" ");
}

// The profile as the writer model sees it: labels and quotes, no internal codes.
export function profileForWriter(p: Profile) {
  return {
    first_name: p.firstName,
    goal: GOAL_LABEL[p.goal],
    bad_night_in_their_words: p.badDay,
    why_they_bought_in_their_words: p.whyBought,
    gets_up: to12(p.wake),
    lights_out: to12(p.bed),
    work: WORK_LABEL[p.work],
    finishes_work: p.workEnd === null ? null : to12(p.workEnd),
    keeps_them_up: p.obstacles.map((o) => OBSTACLE_LABEL[o]),
    already_tried: p.tried.map((t) => TRIED_LABEL[t]),
    last_caffeine: CAFFEINE_LABEL[p.caffeine],
    diet_limits: p.diet.map((d) => DIET_LABEL[d]),
  };
}
