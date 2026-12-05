// Shared types for the quiz -> guide pipeline.

export type Goal = "fall_asleep" | "stay_asleep" | "wake_rested" | "wind_down";
export type WorkPattern = "day" | "evening" | "night_shift" | "home" | "irregular";
export type Obstacle =
  | "racing_thoughts"
  | "phone"
  | "late_caffeine"
  | "noise_light"
  | "late_meals"
  | "work_stress"
  | "family"
  | "irregular_hours";
export type Tried = "melatonin" | "tea" | "no_screens" | "meditation" | "exercise" | "nothing";
export type Caffeine = "none" | "morning" | "afternoon" | "evening";
export type Diet = "none" | "vegan" | "no_dairy" | "no_sugar" | "gluten_free";
export type SafetyFlag = "pregnant" | "medication" | "condition";

// The quiz answer a guide line can point back to.
export type AnswerKey =
  | "goal"
  | "bad_day"
  | "schedule"
  | "obstacles"
  | "tried"
  | "caffeine"
  | "diet"
  | "why_bought";

// Step 1 output: exactly what the customer typed or picked.
export type RawAnswers = {
  first_name: string;
  goal: Goal;
  bad_day: string;
  wake_time: string; // "HH:MM", 24 h
  bed_time: string; // "HH:MM", 24 h
  work: WorkPattern;
  work_end?: string; // "HH:MM", only when they work set hours
  obstacles: Obstacle[];
  tried: Tried[];
  caffeine: Caffeine;
  diet: Diet[];
  why_bought: string;
  pregnant: boolean;
  medication: boolean;
  condition: boolean;
};

// Step 2 output. Times are minutes after midnight.
export type Profile = {
  firstName: string;
  goal: Goal;
  badDay: string;
  whyBought: string;
  wake: number;
  bed: number;
  work: WorkPattern;
  workEnd: number | null;
  obstacles: Obstacle[];
  tried: Tried[];
  caffeine: Caffeine;
  diet: Diet[];
  flags: SafetyFlag[];
};

export type Slot = "morning" | "afternoon" | "evening" | "wind_down" | "bedtime" | "night";

// One entry of the approved content library.
export type Tip = {
  id: string;
  title: string;
  how: string; // may use {wake} {bed} {workEnd} {when}
  slot: Slot;
  anchor: { ref: "wake" | "bed" | "work_end"; offsetMin: number };
  base?: boolean; // fits every customer
  product?: boolean;
  goals?: Goal[];
  obstacles?: Obstacle[];
  caffeine?: Caffeine[];
  work?: WorkPattern[]; // matches these patterns
  onlyWork?: WorkPattern[]; // never shown to anyone else
  notWork?: WorkPattern[]; // never shown to these
  notIfTried?: Tried[];
  unsafeFor?: SafetyFlag[];
  source: string;
};

export type Reason = { answerKey: AnswerKey; detail: string };

// Step 4 output: a tip that fits this customer, the clock time it lands on and why it was picked.
export type Candidate = {
  tip: Tip;
  when: number; // minutes after midnight
  score: number;
  reasons: Reason[];
};

export type GuideItem = {
  id: string;
  day: number; // 1..7
  tipId: string;
  what: string;
  when: string; // "HH:MM", 24 h
  how: string;
  because: string;
  answerKey: AnswerKey;
};

export type Draft = {
  title: string;
  intro: string;
  days: { day: number; focus: string; items: Omit<GuideItem, "id" | "day">[] }[];
};

export type Usage = {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  costUsd: number | null; // as reported by OpenRouter; null when it did not report one
};

export type CheckReport = {
  rejected: { tipId: string; day: number; rule: string; detail: string }[];
  rewritten: number;
  droppedGeneric: number;
  backfilled: number;
  swapTest: "run" | "skipped (no model key)";
};

export type StoredGuide = {
  id: string;
  createdAt: string;
  answers: RawAnswers;
  profile: Profile;
  title: string;
  intro: string;
  focus: Record<number, string>;
  items: GuideItem[];
  safetyLines: string[];
  removedTipIds: string[];
  writer: "model" | "stand-in";
  fallback?: string; // set when a key exists but the model could not be used
  model: string | null;
  usage: Usage | null;
  ms: number;
  checks: CheckReport;
};

export type EventType = "guide_opened" | "item_done" | "item_undone";
export type GuideEvent = {
  id: string;
  guideId: string;
  itemId: string | null;
  type: EventType;
  createdAt: string;
};
