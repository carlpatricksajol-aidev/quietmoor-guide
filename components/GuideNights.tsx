"use client";

// The part of the guide the customer uses: one night at a time, steps they can tick.
// A tick shows at once, is stored as an event (step 8), and is taken back if the store
// refuses it. Every night is in the page, so the print stylesheet can show all seven.
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition, type KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";
import { StepIcon } from "@/components/StepIcon";
import type { DayView, LineView } from "@/lib/pipeline/7-render";

type Tip = { day: number; what: string; time: string } | null;

export function GuideNights(props: {
  guideId: string;
  days: DayView[];
  startNight: number;
  productName: string;
  hasProduct: boolean; // false when the safety gate left the product out: then no picture of it
  tip: Tip; // step 8's pick, worked out on the server from the stored events
}) {
  const { days } = props;
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [night, setNight] = useState(props.startNight);
  const [notSaved, setNotSaved] = useState(false);

  const isDone = (l: LineView) => over[l.id] ?? l.done;
  const doneIn = (d: DayView) => d.lines.filter(isDone).length;
  const tonight = days.find((d) => d.lines.some((l) => !isDone(l)))?.day ?? null;
  const day = days.find((d) => d.day === night) ?? days[0];
  const done = doneIn(day);
  const next = day.lines.find((l) => !isDone(l)) ?? null;
  const allDone = days.reduce((n, d) => n + doneIn(d), 0);
  const total = days.reduce((n, d) => n + d.lines.length, 0);
  const after = days.find((d) => d.day > day.day && d.lines.some((l) => !isDone(l))) ?? null;

  async function toggle(id: string, value: boolean) {
    setOver((o) => ({ ...o, [id]: value }));
    setNotSaved(false);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guideId: props.guideId, itemId: id, type: value ? "item_done" : "item_undone" }),
      });
      if (!res.ok) throw new Error("not saved");
      startTransition(() => router.refresh());
    } catch {
      setOver((o) => {
        const rest = { ...o };
        delete rest[id];
        return rest;
      });
      setNotSaved(true);
    }
  }

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const at = days.findIndex((d) => d.day === night);
    const to = days[(at + (e.key === "ArrowRight" ? 1 : -1) + days.length) % days.length];
    setNight(to.day);
    document.getElementById(`night-tab-${to.day}`)?.focus();
    e.preventDefault();
  }

  const label = day.day === tonight ? `Tonight · Night ${day.day} of ${days.length}` : `Night ${day.day} of ${days.length}`;

  return (
    <div className="nights">
      <section className="tonight no-print" aria-label={label} data-photo={props.hasProduct || undefined}>
        {props.hasProduct ? (
          <Image
            className="tonight__img"
            src="/brand/hero-1200.webp"
            alt=""
            width={1200}
            height={679}
            sizes="(min-width: 720px) 380px, 1px"
          />
        ) : null}
        <div className="tonight__top">
          <p className="tonight__label">{label}</p>
          <p className="tonight__all">
            {allDone} of {total} in the week
          </p>
        </div>
        <h2 className="tonight__focus" key={day.day}>
          {day.focus || `Night ${day.day}`}
        </h2>
        <div className="tonight__progress">
          <p className="tonight__count" aria-live="polite">
            <span className="tonight__n" key={done}>
              {done}
            </span>{" "}
            of {day.lines.length} steps done
          </p>
          <span className="tonight__dots" aria-hidden="true">
            {day.lines.map((l) => (
              <i key={l.id} data-on={isDone(l) || undefined} />
            ))}
          </span>
        </div>
        {next ? (
          <p className="tonight__next">
            <span className="tonight__next-label">Next</span>
            <span className="tonight__next-time">{next.time}</span>
            <span className="tonight__next-what">{next.what}</span>
          </p>
        ) : (
          <p className="tonight__next">
            <span className="tonight__next-label">Night {day.day} is done</span>
            {after ? (
              <button type="button" className="tonight__go" onClick={() => setNight(after.day)}>
                Go to night {after.day}
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : null}
          </p>
        )}
        {props.tip && allDone > 0 && props.tip.day !== day.day ? (
          <p className="tonight__tip">
            Tomorrow&apos;s tip · Night {props.tip.day}, {props.tip.time}: {props.tip.what}
          </p>
        ) : null}
        <p className="tonight__status" role="status">
          {notSaved ? "That tick was not saved. Try again" : ""}
        </p>
      </section>

      <div className="night-tabs no-print" role="tablist" aria-label="Nights" onKeyDown={onTabKey}>
        {days.map((d) => {
          const n = doneIn(d);
          const state = n === d.lines.length ? "done" : n > 0 ? "part" : "open";
          return (
            <button
              key={d.day}
              id={`night-tab-${d.day}`}
              type="button"
              role="tab"
              aria-selected={d.day === night}
              aria-controls={`night-${d.day}`}
              tabIndex={d.day === night ? 0 : -1}
              className="night-tab"
              data-state={state}
              onClick={() => setNight(d.day)}
            >
              <span className="night-tab__word">Night</span>
              <span className="night-tab__n">{d.day}</span>
              <span className="night-tab__dot" aria-hidden="true" />
              <span className="sr-only">
                {state === "done" ? ", done" : state === "part" ? `, ${n} of ${d.lines.length} done` : ""}
                {d.day === tonight ? ", tonight" : ""}
              </span>
            </button>
          );
        })}
      </div>

      {days.map((d) => (
        <section
          key={d.day}
          id={`night-${d.day}`}
          className="day"
          role="tabpanel"
          aria-labelledby={`night-tab-${d.day}`}
          data-off={d.day !== night || undefined}
        >
          <h2 className="day__title">
            <span className="day__n">Night {d.day}</span>
            <span className="day__focus">{d.focus}</span>
          </h2>
          <ol className="rail rail--check">
            {d.lines.map((l) => {
              const on = isDone(l);
              return (
                <li key={l.id} className="rail__row" data-done={on || undefined}>
                  <span className="rail__time">{l.time}</span>
                  <div className="rail__body">
                    <div className="rail__top">
                      <span className="rail__icon">
                        <StepIcon tipId={l.tipId} kind={l.kind} />
                      </span>
                      <p className="rail__what">{l.what}</p>
                      <label className="tick">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) => void toggle(l.id, e.target.checked)}
                          aria-label={`Done: ${l.what}`}
                        />
                        <span className="tick__box" aria-hidden="true">
                          <svg viewBox="0 0 16 16" width="16" height="16">
                            <path d="M3.5 8.5l3 3 6-7" />
                          </svg>
                        </span>
                      </label>
                    </div>
                    <div className="rail__detail">
                      <div>
                        <p className="rail__how">{l.how}</p>
                        <p className="rail__why">
                          <span className="rail__why-label">Why</span> {l.because}
                        </p>
                      </div>
                      {l.kind === "product" ? (
                        <Image
                          className="rail__tin"
                          src="/brand/tin.webp"
                          alt={`A tin of ${props.productName}`}
                          width={96}
                          height={120}
                        />
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {next ? (
        <div className="nextbar no-print">
          <p className="nextbar__text">
            <span className="nextbar__time">{next.time}</span>
            <span className="nextbar__what">{next.what}</span>
          </p>
          <button type="button" className="btn btn--small btn--paper" onClick={() => void toggle(next.id, true)}>
            Done
          </button>
        </div>
      ) : null}
    </div>
  );
}
