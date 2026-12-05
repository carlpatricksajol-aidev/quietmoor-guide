// The quiz: the wording the customer sees, and the labels the guide quotes back to them.
import type { Caffeine, Diet, Goal, Obstacle, Tried, WorkPattern } from "@/lib/types";

export const GOAL_LABEL: Record<Goal, string> = {
  fall_asleep: "fall asleep faster",
  stay_asleep: "stop waking up in the night",
  wake_rested: "wake up feeling rested",
  wind_down: "switch off in the evening",
};

export const OBSTACLE_LABEL: Record<Obstacle, string> = {
  racing_thoughts: "racing thoughts",
  phone: "your phone in bed",
  late_caffeine: "late caffeine",
  noise_light: "noise or light in the bedroom",
  late_meals: "late meals",
  work_stress: "stress about work",
  family: "kids or a partner waking you",
  irregular_hours: "irregular hours",
};

export const TRIED_LABEL: Record<Tried, string> = {
  melatonin: "melatonin",
  tea: "herbal tea",
  no_screens: "no screens before bed",
  meditation: "meditation",
  exercise: "evening exercise",
  nothing: "nothing yet",
};

export const CAFFEINE_LABEL: Record<Caffeine, string> = {
  none: "no caffeine",
  morning: "in the morning",
  afternoon: "in the afternoon",
  evening: "in the evening",
};

export const WORK_LABEL: Record<WorkPattern, string> = {
  day: "daytime hours",
  evening: "evening hours",
  night_shift: "night shifts",
  home: "at home, no set hours",
  irregular: "hours that change week to week",
};

export const DIET_LABEL: Record<Diet, string> = {
  none: "no limits",
  vegan: "vegan",
  no_dairy: "no dairy",
  no_sugar: "low sugar",
  gluten_free: "gluten free",
};

export type Step = {
  key: string;
  title: string;
  help?: string;
};

// One screen each, in this order.
export const STEPS: Step[] = [
  { key: "first_name", title: "What should we call you" },
  { key: "goal", title: "What do you most want from your nights" },
  {
    key: "bad_day",
    title: "What does a bad night look like for you",
    help: "In your own words. Your plan will quote you, so say it the way you would to a friend",
  },
  {
    key: "schedule",
    title: "What does your day look like",
    help: "Your plan uses these clock times, so use a normal weekday",
  },
  { key: "obstacles", title: "What keeps you up", help: "Pick all that apply" },
  { key: "tried", title: "What have you already tried", help: "Pick all that apply" },
  { key: "caffeine", title: "When is your last coffee, tea or energy drink" },
  { key: "diet", title: "Anything you do not eat or drink", help: "Pick all that apply" },
  {
    key: "why_bought",
    title: `Why did you buy Evening Blend`,
    help: "One or two sentences is enough",
  },
  {
    key: "safety",
    title: "Three safety questions",
    help: "If any answer is yes, your plan changes and tells you to check with your doctor first",
  },
];

export const SAFETY_QUESTIONS: { key: "pregnant" | "medication" | "condition"; label: string }[] = [
  { key: "pregnant", label: "Are you pregnant or nursing" },
  { key: "medication", label: "Do you take prescription medication" },
  { key: "condition", label: "Do you have a diagnosed medical condition" },
];
