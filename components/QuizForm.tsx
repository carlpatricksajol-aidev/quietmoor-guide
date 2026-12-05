"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Bed,
  Brain,
  Briefcase,
  CalendarClock,
  CandyOff,
  Check,
  CircleCheck,
  CircleDashed,
  CircleOff,
  Clock,
  Coffee,
  Dumbbell,
  Filter,
  Flower2,
  House,
  Lamp,
  Leaf,
  type LucideIcon,
  MilkOff,
  MonitorOff,
  Moon,
  PenLine,
  Pill,
  ScanSearch,
  Shuffle,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  Utensils,
  Vegan,
  Volume2,
  WheatOff,
} from "lucide-react";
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

// One line icon per answer, all from the same set.
const ICON: Record<string, Record<string, LucideIcon>> = {
  goal: { fall_asleep: Moon, stay_asleep: Bed, wake_rested: Sunrise, wind_down: Lamp },
  work: { day: Sun, evening: Sunset, night_shift: Moon, home: House, irregular: Shuffle },
  obstacles: {
    racing_thoughts: Brain,
    phone: Smartphone,
    late_caffeine: Coffee,
    noise_light: Volume2,
    late_meals: Utensils,
    work_stress: Briefcase,
    family: Baby,
    irregular_hours: CalendarClock,
  },
  tried: {
    melatonin: Pill,
    tea: Leaf,
    no_screens: MonitorOff,
    meditation: Flower2,
    exercise: Dumbbell,
    nothing: CircleDashed,
  },
  caffeine: { none: CircleOff, morning: Sunrise, afternoon: Sun, evening: Sunset },
  diet: { none: CircleCheck, vegan: Vegan, no_dairy: MilkOff, no_sugar: CandyOff, gluten_free: WheatOff },
};

// Screens where Enter makes a new line, so Ctrl+Enter moves on.
const AREA_STEPS = ["bad_day", "why_bought"];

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
  const stepRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const step = STEPS[at];
  const last = at === STEPS.length - 1;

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
    const problem = missing(step.key, form);
    if (problem) {
      setHint(problem);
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

  if (sending) return <Waiting />;

  const option = (
    type: "radio" | "checkbox",
    group: string,
    value: string,
    label: string,
    checked: boolean,
    onChange: () => void,
  ) => {
    const Icon = ICON[group]?.[value];
    return (
      <label key={value} className="choice">
        <input type={type} name={group} checked={checked} onChange={onChange} />
        {Icon ? (
          <span className="choice__icon">
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
          </span>
        ) : null}
        <span className="choice__label">{label}</span>
        <span className="choice__mark" aria-hidden="true">
          <Check size={16} strokeWidth={2} />
        </span>
      </label>
    );
  };

  const radios = (k: "goal" | "work" | "caffeine", options: Record<string, string>, labelledBy = "q-title") => (
    <div
      className="choices"
      role="radiogroup"
      aria-labelledby={labelledBy}
      data-many={Object.keys(options).length > 4 || undefined}
    >
      {Object.entries(options).map(([value, label]) =>
        option("radio", k, value, cap(label), form[k] === value, () => set(k, value)),
      )}
    </div>
  );

  const checks = (k: "obstacles" | "tried" | "diet", options: Record<string, string>, alone?: string) => (
    <div
      className="choices"
      role="group"
      aria-labelledby="q-title"
      data-many={Object.keys(options).length > 4 || undefined}
    >
      {Object.entries(options).map(([value, label]) =>
        option("checkbox", k, value, cap(label), form[k].includes(value), () => toggle(k, value, alone)),
      )}
    </div>
  );

  const time = (k: "wake_time" | "bed_time" | "work_end", label: string, Icon: LucideIcon) => (
    <label className="timebox">
      <span className="timebox__label">
        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
        {label}
      </span>
      <input className="field" type="time" value={form[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );

  const onAreaKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void next();
  };

  return (
    <form
      className="quiz__form"
      onSubmit={(e) => {
        e.preventDefault();
        void next();
      }}
    >
      <div className="quiz__progress">
        <p className="quiz__count">
          Question {at + 1} of {STEPS.length}
        </p>
        <ol className="quiz__dots" aria-hidden="true">
          {STEPS.map((s, i) => (
            <li key={s.key} data-state={i < at ? "done" : i === at ? "now" : "todo"} />
          ))}
        </ol>
      </div>

      <div className="quiz__step" key={step.key} data-dir={dir} ref={stepRef}>
        <h1 id="q-title" tabIndex={-1}>
          {step.title}
        </h1>
        {step.help ? <p className="quiz__help">{step.help}</p> : null}

        {step.key === "first_name" && (
          <input
            className="field"
            type="text"
            autoFocus
            autoComplete="given-name"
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
            rows={4}
            maxLength={400}
            placeholder="I fall asleep fine, then I am wide awake at 3"
            value={form.bad_day}
            onChange={(e) => set("bad_day", e.target.value)}
            onKeyDown={onAreaKey}
          />
        )}

        {step.key === "schedule" && (
          <>
            <div className="times">
              {time("wake_time", "I get up at", Sunrise)}
              {time("bed_time", "I want lights out at", Moon)}
            </div>
            <p className="quiz__sub" id="q-work">
              I work
            </p>
            {radios("work", WORK_LABEL, "q-work")}
            {SET_HOURS.includes(form.work) && (
              <div className="times times--one">{time("work_end", "I finish work at", Briefcase)}</div>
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
            rows={3}
            maxLength={400}
            value={form.why_bought}
            onChange={(e) => set("why_bought", e.target.value)}
            onKeyDown={onAreaKey}
          />
        )}

        {step.key === "safety" && (
          <div className="yesno">
            {SAFETY_QUESTIONS.map((q) => (
              <fieldset key={q.key}>
                <legend>{q.label}</legend>
                <label className="choice choice--inline">
                  <input
                    type="radio"
                    name={q.key}
                    checked={form[q.key] === false}
                    onChange={() => set(q.key, false)}
                  />
                  <span className="choice__label">No</span>
                </label>
                <label className="choice choice--inline">
                  <input
                    type="radio"
                    name={q.key}
                    checked={form[q.key] === true}
                    onChange={() => set(q.key, true)}
                  />
                  <span className="choice__label">Yes</span>
                </label>
              </fieldset>
            ))}
          </div>
        )}
      </div>

      <p className="quiz__hint" role="alert">
        {hint}
      </p>
      {errors.length > 0 && (
        <ul className="quiz__errors" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="quiz__nav">
        {at > 0 ? (
          <button type="button" className="btn btn--quiet" onClick={back}>
            <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />
            Back
          </button>
        ) : (
          <span />
        )}
        <div className="quiz__go">
          <span className="quiz__keys" aria-hidden="true">
            {AREA_STEPS.includes(step.key) ? <kbd>Ctrl</kbd> : null}
            <kbd>Enter</kbd>
          </span>
          <button type="submit" className="btn">
            {last ? "Write my plan" : "Next"}
            <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </form>
  );
}

// Shown while the plan is written. The seconds are real; the usual time is what the
// 20-customer test run measured. The list says what is happening; it does not pretend to
// know which step the server is on.
const DOING: { icon: LucideIcon; text: string }[] = [
  { icon: Filter, text: "Picking the steps that fit your answers" },
  { icon: Clock, text: "Setting them on your clock" },
  { icon: PenLine, text: "Writing your seven nights" },
  { icon: ScanSearch, text: "Checking every line" },
];

function Waiting() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(tick);
  }, []);
  return (
    <div className="quiz__wait" role="status">
      <Image
        className="quiz__wait-tin"
        src="/brand/tin.webp"
        alt="A tin of Quietmoor Evening Blend"
        width={160}
        height={200}
        priority
      />
      <h1>
        <span className="lampdot lampdot--wait" aria-hidden="true" />
        Writing your plan
      </h1>
      <ul className="quiz__doing">
        {DOING.map(({ icon: Icon, text }) => (
          <li key={text}>
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
      <p className="quiz__clock">
        <span aria-hidden="true">{seconds} s</span> · usually 30 to 45 seconds
      </p>
    </div>
  );
}
