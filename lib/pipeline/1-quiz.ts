// Step 1. Quiz: take what the browser sent and accept only well-formed answers.
// Nothing is interpreted here; this step only refuses bad input.
import {
  CAFFEINE_LABEL,
  DIET_LABEL,
  GOAL_LABEL,
  OBSTACLE_LABEL,
  TRIED_LABEL,
  WORK_LABEL,
} from "@/lib/quiz/questions";
import { parseTime } from "@/lib/time";
import type { RawAnswers } from "@/lib/types";

export type QuizResult = { ok: true; answers: RawAnswers } | { ok: false; errors: string[] };

const MAX_TEXT = 400;

function text(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT) : "";
}

function pick<T extends string>(v: unknown, allowed: Record<T, string>): T | null {
  return typeof v === "string" && v in allowed ? (v as T) : null;
}

function pickMany<T extends string>(v: unknown, allowed: Record<T, string>): T[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is T => typeof x === "string" && x in allowed))];
}

export function readQuiz(input: unknown): QuizResult {
  const errors: string[] = [];
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

  const first_name = text(o.first_name).slice(0, 40);
  if (!first_name) errors.push("Tell us your first name");

  const goal = pick(o.goal, GOAL_LABEL);
  if (!goal) errors.push("Pick what you want from your nights");

  const bad_day = text(o.bad_day);
  if (bad_day.split(" ").length < 4) errors.push("Describe a bad night in a few more words");

  const wake_time = text(o.wake_time);
  const bed_time = text(o.bed_time);
  if (parseTime(wake_time) === null) errors.push("Enter the time you get up");
  if (parseTime(bed_time) === null) errors.push("Enter the time you go to bed");

  const work = pick(o.work, WORK_LABEL);
  if (!work) errors.push("Pick your work pattern");

  const work_end = text(o.work_end);
  const needsEnd = work === "day" || work === "evening" || work === "night_shift";
  if (needsEnd && parseTime(work_end) === null) errors.push("Enter the time you finish work");

  const obstacles = pickMany(o.obstacles, OBSTACLE_LABEL);
  if (!obstacles.length) errors.push("Pick at least one thing that keeps you up");

  let tried = pickMany(o.tried, TRIED_LABEL);
  if (!tried.length) tried = ["nothing"];
  if (tried.length > 1) tried = tried.filter((t) => t !== "nothing");

  const caffeine = pick(o.caffeine, CAFFEINE_LABEL);
  if (!caffeine) errors.push("Pick when you have your last caffeine");

  let diet = pickMany(o.diet, DIET_LABEL);
  if (!diet.length) diet = ["none"];
  if (diet.length > 1) diet = diet.filter((d) => d !== "none");

  const why_bought = text(o.why_bought);
  if (why_bought.split(" ").length < 3) errors.push("Tell us why you bought Evening Blend");

  for (const k of ["pregnant", "medication", "condition"] as const) {
    if (typeof o[k] !== "boolean") errors.push("Answer all three safety questions");
  }

  if (errors.length || !goal || !work || !caffeine) {
    return { ok: false, errors: [...new Set(errors)] };
  }

  return {
    ok: true,
    answers: {
      first_name,
      goal,
      bad_day,
      wake_time,
      bed_time,
      work,
      work_end: needsEnd ? work_end : undefined,
      obstacles,
      tried,
      caffeine,
      diet,
      why_bought,
      pregnant: o.pregnant === true,
      medication: o.medication === true,
      condition: o.condition === true,
    },
  };
}
