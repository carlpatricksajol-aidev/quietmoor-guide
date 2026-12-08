"use client";

// The quiz: one question per screen and nothing else on it. The question is set large at the
// left with its number huge behind it, the answers are at the right, and one bar at the foot
// holds Back, the progress and Continue. Enter moves on. Arriving from the landing
// page with a goal or a lights-out time already picked starts with those answers filled in.
// The questions, their keys, the rules for moving on and the POST are the pipeline's step 1.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Ban,
  Brain,
  CalendarClock,
  Check,
  CircleSlash,
  Clock3,
  Coffee,
  Dumbbell,
  Flower2,
  House,
  Laptop,
  Leaf,
  MilkOff,
  MonitorOff,
  Moon,
  MoonStar,
  Pill,
  Shuffle,
  Smartphone,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Utensils,
  UtensilsCrossed,
  VolumeX,
  CandyOff,
  WheatOff,
  type LucideIcon,
} from "lucide-react";
import { ProductArt } from "@/components/ProductArt";
import { Arrow } from "@/components/QuizCta";
import { BRAND } from "@/lib/brand";
import { parsePrefill } from "@/lib/prefill";
import {
  CAFFEINE_LABEL,
  DIET_LABEL,
  GOAL_LABEL,
  OBSTACLE_LABEL,
  SAFETY_QUESTIONS,
  STEPS,
  TRIED_LABEL,
  WORK_LABEL,
} from "@/lib/quiz/questions";
import { to24 } from "@/lib/time";

type Form = {
  first_name: string;
  goal: string;
  bad_day: string;
  wake_time: string;
  bed_time: string;
  work: string;
  work_end: string;
  obstacles: string[];
  tried: string[];
  caffeine: string;
  diet: string[];
  why_bought: string;
  pregnant: boolean | null;
  medication: boolean | null;
  condition: boolean | null;
};

const EMPTY: Form = {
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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SET_HOURS = ["day", "evening", "night_shift"];
const CAFFEINE_OPTION: Record<string, string> = { ...CAFFEINE_LABEL, none: "I do not have caffeine" };

// Screens where you type. On a phone the Continue button then sits right under the box,
// above the keyboard. In the two long ones Enter makes a new line, so Ctrl+Enter moves on.
const TYPING_STEPS = ["first_name", "bad_day", "why_bought"];
const AREA_STEPS = ["bad_day", "why_bought"];

// A short line above some questions, using the first name once we have it.
function hello(key: string, name: string): string {
  if (!name) return "";
  switch (key) {
    case "goal":
      return `Good to meet you, ${name}`;
    case "bad_day":
      return `Take your time with this one, ${name}`;
    case "why_bought":
      return `Nearly there, ${name}`;
    case "safety":
      return `Last one, ${name}`;
    default:
      return "";
  }
}

// One line icon per answer tile.
const ICON: Record<string, LucideIcon> = {
  // goal
  fall_asleep: Moon,
  stay_asleep: Clock3,
  wake_rested: Sunrise,
  wind_down: Sunset,
  // work
  day: Sun,
  "work:evening": Sunset,
  night_shift: MoonStar,
  home: House,
  irregular: Shuffle,
  // what keeps you up
  racing_thoughts: Brain,
  phone: Smartphone,
  late_caffeine: Coffee,
  noise_light: VolumeX,
  late_meals: Utensils,
  work_stress: Laptop,
  family: Users,
  irregular_hours: CalendarClock,
  // tried
  melatonin: Pill,
  tea: Leaf,
  no_screens: MonitorOff,
  meditation: Flower2,
  exercise: Dumbbell,
  nothing: CircleSlash,
  // caffeine
  "caffeine:none": Ban,
  morning: Sunrise,
  afternoon: Sun,
  "caffeine:evening": Moon,
  // diet
  "diet:none": UtensilsCrossed,
  vegan: Sprout,
  no_dairy: MilkOff,
  no_sugar: CandyOff,
  gluten_free: WheatOff,
};
const iconFor = (group: string, value: string): LucideIcon => ICON[`${group}:${value}`] ?? ICON[value] ?? Moon;

// What is still missing on a screen, in the customer's language. Empty string means go on.
function missing(key: string, f: Form): string {
  switch (key) {
    case "first_name":
      return f.first_name.trim() ? "" : "Enter your first name";
    case "goal":
      return f.goal ? "" : "Pick one";
    case "bad_day":
      return f.bad_day.trim().split(/\s+/).length >= 4 ? "" : "A few more words, so the plan can quote you";
    case "schedule":
      if (!f.wake_time || !f.bed_time) return "Enter both times";
      if (!f.work) return "Pick the line that fits your work";
      if (SET_HOURS.includes(f.work) && !f.work_end) return "Enter the time you finish work";
      return "";
    case "obstacles":
      return f.obstacles.length ? "" : "Pick at least one";
    case "caffeine":
      return f.caffeine ? "" : "Pick one";
    case "why_bought":
      return f.why_bought.trim().split(/\s+/).length >= 3 ? "" : "A few more words";
    case "safety":
      return f.pregnant === null || f.medication === null || f.condition === null
        ? "Answer all three"
        : "";
    default:
      return "";
  }
}

export function QuizForm() {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [hint, setHint] = useState("");
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [picked, setPicked] = useState<{ goal: boolean; bed: boolean }>({ goal: false, bed: false });
  const stepRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const step = STEPS[at];
  const last = at === STEPS.length - 1;

  // Arriving from the landing page: a goal picked in the hero, or a lights-out time picked
  // beside the example, is in the address. It becomes the starting answer and can be changed.
  useEffect(() => {
    const pre = parsePrefill(window.location.search);
    if (!pre) return;
    setForm((f) => ({
      ...f,
      goal: pre.goal ?? f.goal,
      wake_time: pre.wake !== undefined ? to24(pre.wake) : f.wake_time,
      bed_time: pre.bed !== undefined ? to24(pre.bed) : f.bed_time,
      work: pre.workEnd !== undefined ? "day" : f.work,
      work_end: pre.workEnd !== undefined ? to24(pre.workEnd) : f.work_end,
      obstacles: pre.obstacles ?? f.obstacles,
    }));
    setPicked({ goal: pre.goal !== undefined, bed: pre.bed !== undefined });
  }, []);

  // After a move, put the keyboard where the answer goes: the text box, or the question.
  useEffect(() => {
    if (!moved.current) return;
    const box = stepRef.current;
    const target =
      box?.querySelector<HTMLElement>("input[type=text], textarea") ?? box?.querySelector<HTMLElement>("h1");
    target?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [at]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setHint("");
  };

  const toggle = (k: "obstacles" | "tried" | "diet", v: string, alone?: string) => {
    setForm((f) => {
      const had = f[k].includes(v);
      let list = had ? f[k].filter((x) => x !== v) : [...f[k], v];
      // "Nothing yet" and "No limits" stand alone.
      if (alone && !had) list = v === alone ? [alone] : list.filter((x) => x !== alone);
      return { ...f, [k]: list };
    });
    setHint("");
  };

  function back() {
    moved.current = true;
    setDir("back");
    setAt(at - 1);
    setHint("");
  }

  async function next() {
    if (sending) return;
    const problem = missing(step.key, form);
    if (problem) {
      setHint(problem);
      // On a long screen the hint can be above the fold of a phone: bring it into view.
      requestAnimationFrame(() =>
        stepRef.current?.querySelector(".quiz__hint")?.scrollIntoView({ block: "nearest" }),
      );
      return;
    }
    if (!last) {
      moved.current = true;
      setDir("fwd");
      setAt(at + 1);
      return;
    }

    setSending(true);
    setErrors([]);
    try {
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { id?: string; errors?: string[] };
      if (res.ok && data.id) {
        router.push(`/guide/${data.id}`);
        return;
      }
      setErrors(data.errors?.length ? data.errors : ["Your plan could not be made. Try again"]);
    } catch {
      setErrors(["Your plan could not be made. Check your connection and try again"]);
    }
    setSending(false);
  }

  // Enter moves on from anywhere on the screen (not only from inside a text box). In the
  // two long text boxes Enter makes a new line; on a button or a link it does what it says.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.tagName === "A")) return;
      e.preventDefault();
      void nextRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (sending) return <Waiting form={form} />;

  const name = form.first_name.trim();
  const greeting = hello(step.key, name);
  const no = String(at + 1).padStart(2, "0");
  const fromLanding =
    step.key === "goal" && picked.goal
      ? "From your pick on the first page. Change it if you like."
      : step.key === "schedule" && picked.bed
        ? "Lights out is set from the example you tried. Change anything."
        : "";

  // An answer tile: a real radio or checkbox under a large white card with an icon.
  const tile = (
    type: "radio" | "checkbox",
    group: string,
    value: string,
    label: string,
    checked: boolean,
    onChange: () => void,
  ) => {
    const Icon = iconFor(group, value);
    return (
      <label key={value} className="tile">
        <input type={type} name={group} checked={checked} onChange={onChange} />
        <span className="tile__icon" aria-hidden="true">
          <Icon size={24} strokeWidth={1.5} />
        </span>
        <span className="tile__label">{label}</span>
        <span className="tile__tick" aria-hidden="true">
          <Check size={14} strokeWidth={2.4} />
        </span>
      </label>
    );
  };

  const radios = (k: "goal" | "work" | "caffeine", options: Record<string, string>, labelledBy = "q-title") => (
    <div className="tiles" role="radiogroup" aria-labelledby={labelledBy} data-n={Object.keys(options).length}>
      {Object.entries(options).map(([value, label]) =>
        tile("radio", k, value, cap(label), form[k] === value, () => set(k, value)),
      )}
    </div>
  );

  const checks = (k: "obstacles" | "tried" | "diet", options: Record<string, string>, alone?: string) => (
    <div className="tiles" role="group" aria-labelledby="q-title" data-n={Object.keys(options).length}>
      {Object.entries(options).map(([value, label]) =>
        tile("checkbox", k, value, cap(label), form[k].includes(value), () => toggle(k, value, alone)),
      )}
    </div>
  );

  const time = (k: "wake_time" | "bed_time" | "work_end", label: string) => (
    <label className="timebox">
      <span className="timebox__label">{label}</span>
      <input className="field mono" type="time" value={form[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );

  const onAreaKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void next();
  };

  return (
    <div className="quiz on-tint" data-typing={TYPING_STEPS.includes(step.key) || undefined}>
      <header className="quiz__top">
        <Link href="/" className="wordmark" aria-label={`${BRAND.name}, home`}>
          {BRAND.name}
        </Link>
        <p className="quiz__count mono">
          {no} / {STEPS.length}
        </p>
      </header>

      <form
        className="quiz__panel"
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <div className="quiz__step" key={step.key} data-dir={dir} data-step={step.key} ref={stepRef}>
          <div className="quiz__ask">
            <span className="quiz__ghost" aria-hidden="true">
              {no}
            </span>
            {greeting ? <p className="quiz__hello">{greeting}</p> : null}
            <h1 id="q-title" className="quiz__q" tabIndex={-1}>
              {step.title}
            </h1>
            {step.help ? <p className="quiz__help">{step.help}</p> : null}
            {fromLanding ? <p className="quiz__help quiz__help--note">{fromLanding}</p> : null}
          </div>

          <div className="quiz__answer">
            {/* What is still missing sits above the answer, so a phone keyboard cannot cover it. */}
            <p className="quiz__hint" role="alert">
              {hint}
            </p>

            {step.key === "first_name" && (
              <input
                className="field field--name"
                type="text"
                autoFocus
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="next"
                aria-labelledby="q-title"
                maxLength={40}
                value={form.first_name}
                onChange={(e) => set("first_name", e.target.value)}
              />
            )}

            {step.key === "goal" && radios("goal", GOAL_LABEL)}

            {step.key === "bad_day" && (
              <textarea
                className="field field--area"
                aria-labelledby="q-title"
                rows={5}
                maxLength={400}
                placeholder="For example: I fall asleep fine, then I am wide awake at 3"
                value={form.bad_day}
                onChange={(e) => set("bad_day", e.target.value)}
                onKeyDown={onAreaKey}
              />
            )}

            {step.key === "schedule" && (
              <>
                <div className="times">
                  {time("wake_time", "I get up at")}
                  {time("bed_time", "Lights out at")}
                </div>
                <p className="quiz__sub" id="q-work">
                  I work
                </p>
                {radios("work", WORK_LABEL, "q-work")}
                {SET_HOURS.includes(form.work) && (
                  <div className="times times--one">{time("work_end", "I finish work at")}</div>
                )}
              </>
            )}

            {step.key === "obstacles" && checks("obstacles", OBSTACLE_LABEL)}
            {step.key === "tried" && checks("tried", TRIED_LABEL, "nothing")}
            {step.key === "caffeine" && radios("caffeine", CAFFEINE_OPTION)}
            {step.key === "diet" && checks("diet", DIET_LABEL, "none")}

            {step.key === "why_bought" && (
              <textarea
                className="field field--area"
                aria-labelledby="q-title"
                rows={4}
                maxLength={400}
                placeholder="For example: I wanted an evening routine that is not pills"
                value={form.why_bought}
                onChange={(e) => set("why_bought", e.target.value)}
                onKeyDown={onAreaKey}
              />
            )}

            {step.key === "safety" && (
              <>
                <div className="yesno">
                  {SAFETY_QUESTIONS.map((q) => (
                    <fieldset key={q.key}>
                      <legend>{q.label}</legend>
                      <div className="yesno__pair">
                        <label className="yn">
                          <input
                            type="radio"
                            name={q.key}
                            checked={form[q.key] === false}
                            onChange={() => set(q.key, false)}
                          />
                          <span>No</span>
                        </label>
                        <label className="yn">
                          <input
                            type="radio"
                            name={q.key}
                            checked={form[q.key] === true}
                            onChange={() => set(q.key, true)}
                          />
                          <span>Yes</span>
                        </label>
                      </div>
                    </fieldset>
                  ))}
                </div>
                <p className="quiz__care">A yes does not end the quiz. It makes your plan more careful.</p>
              </>
            )}

            {errors.length > 0 && (
              <ul className="quiz__errors" role="alert">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="quiz__nav">
          <div className="quiz__navrow">
            {at > 0 ? (
              <button type="button" className="quiz__back textlink" onClick={back}>
                Back
              </button>
            ) : (
              <span className="quiz__back" />
            )}
            <div
              className="quiz__segs"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuenow={at + 1}
            >
              {STEPS.map((x, i) => (
                <i key={x.key} data-on={i <= at || undefined} />
              ))}
            </div>
            <p className="quiz__keys" aria-hidden="true">
              {AREA_STEPS.includes(step.key) ? "Ctrl + Enter" : "Enter"}
            </p>
            <button type="submit" className="btn btn--lime quiz__continue">
              {last ? "Write my plan" : "Continue"}
              <Arrow />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// Shown while the plan is written: one blue screen, the tin, and the seconds counted large
// behind it. The seconds are real; the usual time is what the 20-customer test run measured.
// The line under the heading says what the server does, one thing at a time, and goes round:
// the page cannot know which step the server is on, so it never claims one.
const DOING = [
  "Picking the steps that fit your answers",
  "Setting them on your clock",
  "Writing your seven nights",
  "Checking every line",
  "Matching products to your answers",
];

function Waiting({ form }: { form: Form }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    window.scrollTo({ top: 0 });
    return () => clearInterval(tick);
  }, []);
  const name = form.first_name.trim();
  const doing = DOING[Math.floor(seconds / 5) % DOING.length];
  return (
    <div className="wait on-blue">
      <Link href="/" className="wordmark wait__mark" aria-label={`${BRAND.name}, home`}>
        {BRAND.name}
      </Link>
      <div className="wrap wait__grid">
        <div className="wait__text">
          <p className="label">Writing your plan</p>
          <h1 className="wait__h" role="status">
            {name ? `One moment, ${name}` : "One moment"}
          </h1>
          <p className="wait__doing" key={doing} aria-hidden="true">
            {doing}
          </p>
          <p className="wait__usual">Usually 30 to 45 seconds</p>
        </div>
        <div className="wait__stage" aria-hidden="true">
          <span className="wait__ghost">{seconds}</span>
          <ProductArt id="evening-blend" decorative sizes="(max-width: 860px) 60vw, 420px" />
        </div>
      </div>
    </div>
  );
}
