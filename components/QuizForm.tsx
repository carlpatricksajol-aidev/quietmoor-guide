"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  const [hint, setHint] = useState("");
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const step = STEPS[at];
  const last = at === STEPS.length - 1;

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

  async function next() {
    const problem = missing(step.key, form);
    if (problem) {
      setHint(problem);
      return;
    }
    if (!last) {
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

  const radios = (k: "goal" | "work" | "caffeine", options: Record<string, string>) => (
    <div className="choices" role="radiogroup" aria-labelledby="q-title">
      {Object.entries(options).map(([value, label]) => (
        <label key={value} className="choice">
          <input type="radio" name={k} checked={form[k] === value} onChange={() => set(k, value)} />
          <span>{cap(label)}</span>
        </label>
      ))}
    </div>
  );

  const checks = (k: "obstacles" | "tried" | "diet", options: Record<string, string>, alone?: string) => (
    <div className="choices" role="group" aria-labelledby="q-title">
      {Object.entries(options).map(([value, label]) => (
        <label key={value} className="choice">
          <input
            type="checkbox"
            checked={form[k].includes(value)}
            onChange={() => toggle(k, value, alone)}
          />
          <span>{cap(label)}</span>
        </label>
      ))}
    </div>
  );

  return (
    <form
      className="quiz__form"
      onSubmit={(e) => {
        e.preventDefault();
        void next();
      }}
    >
      <p className="quiz__count">
        Question {at + 1} of {STEPS.length}
      </p>
      <div className="quiz__bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${(at + 1) / STEPS.length})` }} />
      </div>

      <h1 id="q-title">{step.title}</h1>
      {step.help ? <p className="quiz__help">{step.help}</p> : null}

      {step.key === "first_name" && (
        <input
          key="first_name"
          className="field"
          type="text"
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
          key="bad_day"
          className="field field--area"
          aria-labelledby="q-title"
          rows={4}
          maxLength={400}
          placeholder="I fall asleep fine, then I am wide awake at 3"
          value={form.bad_day}
          onChange={(e) => set("bad_day", e.target.value)}
        />
      )}

      {step.key === "schedule" && (
        <>
          <div className="times">
            <label>
              <span>I get up at</span>
              <input
                className="field"
                type="time"
                value={form.wake_time}
                onChange={(e) => set("wake_time", e.target.value)}
              />
            </label>
            <label>
              <span>I want lights out at</span>
              <input
                className="field"
                type="time"
                value={form.bed_time}
                onChange={(e) => set("bed_time", e.target.value)}
              />
            </label>
          </div>
          <p className="quiz__sub">I work</p>
          {radios("work", WORK_LABEL)}
          {SET_HOURS.includes(form.work) && (
            <div className="times">
              <label>
                <span>I finish work at</span>
                <input
                  className="field"
                  type="time"
                  value={form.work_end}
                  onChange={(e) => set("work_end", e.target.value)}
                />
              </label>
            </div>
          )}
        </>
      )}

      {step.key === "obstacles" && checks("obstacles", OBSTACLE_LABEL)}
      {step.key === "tried" && checks("tried", TRIED_LABEL, "nothing")}
      {step.key === "caffeine" && radios("caffeine", CAFFEINE_OPTION)}
      {step.key === "diet" && checks("diet", DIET_LABEL, "none")}

      {step.key === "why_bought" && (
        <textarea
          key="why_bought"
          className="field field--area"
          aria-labelledby="q-title"
          rows={3}
          maxLength={400}
          value={form.why_bought}
          onChange={(e) => set("why_bought", e.target.value)}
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
                <span>No</span>
              </label>
              <label className="choice choice--inline">
                <input
                  type="radio"
                  name={q.key}
                  checked={form[q.key] === true}
                  onChange={() => set(q.key, true)}
                />
                <span>Yes</span>
              </label>
            </fieldset>
          ))}
        </div>
      )}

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
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => {
              setAt(at - 1);
              setHint("");
            }}
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="btn">
          {last ? "Write my plan" : "Next"}
        </button>
      </div>
    </form>
  );
}

// Shown while the plan is written. The seconds are real; the usual time is what the
// 20-customer test run measured.
function Waiting() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(tick);
  }, []);
  return (
    <div className="quiz__wait" role="status">
      <h1>Writing your plan</h1>
      <p>
        Picking the steps that fit your answers, setting them on your clock, writing your seven
        nights and checking every line. This usually takes 30 to 45 seconds.
      </p>
      <p className="quiz__clock" aria-hidden="true">
        {seconds} s
      </p>
    </div>
  );
}
