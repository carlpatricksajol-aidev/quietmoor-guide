"use client";

// The result page: one scroll in numbered parts, one idea per screen.
//   01 Your match: the lead product, large, with the one reason and the one button;
//      then the other picks, each as a large picture with a single line.
//   02 Tonight: the steps of the night, to tick.
//   03 Your box: the plan, what is in it, the total.
// A slim bar under the first screen names the parts, shows which one is on screen and
// jumps between them. Everything shown was worked out on the server (steps 7, 8 and 9);
// this component lays it out, keeps the ticks (shown at once, stored as events, taken back
// if the store refuses), and adds up the first box.
// Every night stays in the page, so the print stylesheet can show it all.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type CSSProperties } from "react";
import {
  BedDouble,
  Check,
  ChevronDown,
  Coffee,
  Lamp,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  type LucideIcon,
} from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { ProductArt } from "@/components/ProductArt";
import { Arrow } from "@/components/QuizCta";
import type { DayView, GuideView, LineKind, LineView } from "@/lib/pipeline/7-render";
import { whereInPlan, type Recommendation, type Recommendations } from "@/lib/pipeline/9-recommend";
import {
  checkoutHref,
  firstBoxPrice,
  firstBoxSaving,
  firstBoxSeparately,
  perNight,
  planContents,
  PLAN_TERMS,
} from "@/lib/plans";
import { perMonth, priceLine, usd } from "@/lib/products";
import { firstSentence, isClock, restAfterFirstSentence, resultTiles } from "@/lib/summary";

type Tip = { day: number; what: string; time: string } | null;
type PartId = "match" | "tonight" | "plan";

const KIND_ICON: Record<LineKind, LucideIcon> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  wind_down: Lamp,
  bedtime: BedDouble,
  night: Moon,
  product: Coffee,
};

const Tick = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M5.5 12.5l4.2 4.2L18.5 7.5" />
  </svg>
);

// A "Why this" button that opens its text in place.
function Why({ id, children, label = "Why this" }: { id: string; children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="why" data-open={open || undefined}>
      <button
        type="button"
        className="why__btn no-print"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <div className="why__body" id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

export function Result(props: {
  view: GuideView;
  recs: Recommendations;
  goesWith: Record<string, string>; // approved step id -> the recommended product it goes with
  tip: Tip; // step 8's pick, worked out on the server from the stored events
  removed: number; // steps the safety questions took out
}) {
  const { view, recs } = props;
  const { days } = view;
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [night, setNight] = useState(view.currentNight);
  const [at, setAt] = useState<PartId>(recs.picks.length ? "match" : "tonight");
  const [added, setAdded] = useState<string[]>([]);
  const [notSaved, setNotSaved] = useState(false);

  // Which part is on screen: the last one whose top has passed under the bar.
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let on: PartId | null = null;
      for (const [id, part] of [
        ["match", "match"],
        ["picks", "match"],
        ["tonight", "tonight"],
        ["plan", "plan"],
      ] as const) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 200) on = part;
      }
      if (on) setAt(on);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const isDone = (l: LineView) => over[l.id] ?? l.done;
  const doneIn = (d: DayView) => d.lines.filter(isDone).length;
  const tonight = days.find((d) => d.lines.some((l) => !isDone(l))) ?? null;
  const next = tonight?.lines.find((l) => !isDone(l)) ?? null;
  const allDone = days.reduce((n, d) => n + doneIn(d), 0);
  const total = days.reduce((n, d) => n + d.lines.length, 0);
  const tiles = resultTiles(tonight, recs);
  const [lead, ...others] = recs.picks;
  const advice = recs.plan;
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
  }

  // "Start tonight": tonight's night, its first open step.
  function startTonight() {
    if (tonight) setNight(tonight.day);
    requestAnimationFrame(() => {
      const el = document.getElementById(next ? `step-${next.id}` : "tonight");
      el?.scrollIntoView({ block: next ? "center" : "start", behavior: calm() ? "auto" : "smooth" });
      el?.focus({ preventScroll: true });
    });
  }

  async function toggle(id: string, value: boolean) {
    setOver((o) => ({ ...o, [id]: value }));
    setNotSaved(false);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guideId: view.id, itemId: id, type: value ? "item_done" : "item_undone" }),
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

  const check = (l: LineView) => (
    <label className="tick no-print">
      <input
        type="checkbox"
        checked={isDone(l)}
        onChange={(e) => void toggle(l.id, e.target.checked)}
        aria-label={`Done: ${l.what}`}
      />
      <span className="tick__box" aria-hidden="true">
        <Tick />
      </span>
    </label>
  );

  // ---- The plan's sums (the same on the match bar and the plan card) ----
  const plan = advice.kind === "plan" ? advice.plan : null;
  const extras = advice.kind === "plan" ? advice.extras : [];
  const chosen = extras.filter((x) => added.includes(x.id));
  const firstBox = plan ? firstBoxPrice(plan) + chosen.reduce((sum, x) => sum + x.price, 0) : 0;
  const planPrice = plan
    ? plan.firstBoxPrice !== undefined
      ? `First box ${usd(plan.firstBoxPrice)}, then ${perMonth(plan.monthlyPrice)}`
      : perMonth(plan.monthlyPrice)
    : "";
  const planHref = plan ? checkoutHref(plan.id, added, view.id) : "";
  const addOn = (id: string) => setAdded((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  const noPlan =
    advice.kind === "none" ? (
      <div className="notice res__noplan">
        {recs.note ? <p>{recs.note}</p> : null}
        <p>{advice.message}</p>
        {advice.standalone.length ? (
          <ul className="res__alone">
            {advice.standalone.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <span className="mono">{usd(p.price)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    ) : null;

  const introLine = firstSentence(view.intro);
  const inBox = plan ? [...plan.monthly, ...plan.firstBox, ...chosen.map((x) => x.id)] : [];
  const canAdd = (id: string) => extras.some((x) => x.id === id);

  // The parts of the page, numbered in the order they come.
  const parts = [
    recs.picks.length ? { id: "match" as const, label: "Your match", sub: tiles.find((t) => t.key === "match")?.text } : null,
    { id: "tonight" as const, label: "Tonight", sub: tiles.find((t) => t.key === "tonight")?.text },
    { id: "plan" as const, label: "Your box", sub: tiles.find((t) => t.key === "plan")?.text },
  ].filter((x) => x !== null);
  const no = (id: PartId) => String(parts.findIndex((x) => x.id === id) + 1).padStart(2, "0");

  return (
    <article className="res">
      {/* ---- The first screen: the match, large ---- */}
      {lead ? (
        <header id="match" className="rx-hero on-blue">
          <div className="wrap rx-hero__grid">
            <div className="rx-hero__text">
              <p className="label">{no("match")} Your match</p>
              <h1 className="rx-hero__h">{view.firstName}, this is your match</h1>
              <p className="rx-hero__name">
                <b>{lead.product.name}</b>
                <span>{lead.product.kind}</span>
              </p>
              <p className="rx-hero__why">{firstSentence(lead.reason.text)}</p>
              <div className="rx-hero__buy no-print">
                {plan ? (
                  <>
                    <Link href={planHref} className="btn btn--lime rx-btn">
                      Start this plan
                      <Arrow />
                    </Link>
                    <p className="rx-hero__price">
                      <b className="mono">{planPrice}</b>
                      <span>{PLAN_TERMS[1]}</span>
                    </p>
                  </>
                ) : (
                  <button type="button" className="btn btn--lime rx-btn" onClick={startTonight}>
                    Start tonight
                    <Arrow />
                  </button>
                )}
              </div>
              <p className="rx-hero__print">{plan ? planPrice : priceLine(lead.product)}</p>
            </div>
            <div
              className="rx-hero__stage"
              aria-hidden="true"
              style={{ "--n": lead.product.name.split(" ")[0].length } as CSSProperties}
            >
              <span className="rx-hero__ghost">{lead.product.name.split(" ")[0]}</span>
              <ProductArt id={lead.product.id} decorative sizes="(max-width: 860px) 60vw, 420px" />
            </div>
          </div>
        </header>
      ) : (
        <header className="rx-hero rx-hero--plain on-tint">
          <div className="wrap">
            <div className="rx-hero__text">
              <p className="label">Your result</p>
              <h1 className="rx-hero__h">{view.firstName}, your seven nights are ready</h1>
              <div className="rx-hero__buy no-print">
                <button type="button" className="btn btn--lime rx-btn" onClick={startTonight}>
                  Start tonight
                  <Arrow />
                </button>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* ---- The bar: the parts of the page ---- */}
      <nav className="rx-nav no-print" aria-label="Your result">
        <div className="wrap rx-nav__row">
          <ol className="rx-nav__parts">
            {parts.map((x) => (
              <li key={x.id}>
                <a
                  href={`#${x.id}`}
                  aria-current={at === x.id ? "true" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    jump(x.id === "match" ? "match" : x.id);
                  }}
                >
                  <span className="rx-nav__no mono">{no(x.id)}</span>
                  <span className="rx-nav__label">{x.label}</span>
                  {x.sub ? <span className="rx-nav__sub">{x.sub}</span> : null}
                </a>
              </li>
            ))}
          </ol>
          {plan ? (
            <Link href={planHref} className="btn btn--ink btn--small rx-nav__go">
              Start this plan
            </Link>
          ) : null}
        </div>
      </nav>

      {view.safetyLines.length > 0 && (
        <div className="wrap">
          <section className="notice res__safety" aria-labelledby="safety-title">
            <h2 id="safety-title" className="h-card">
              Before you start
            </h2>
            {view.safetyLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        </div>
      )}

      {/* ---- The other picks: one large picture and one line each ---- */}
      {others.length ? (
        <section id="picks" className="rx-sec" aria-labelledby="picks-title">
          <div className="wrap">
            <header className="rx-head">
              <h2 id="picks-title" className="h-section">
                {others.length === 1 ? "One more, picked from your answers" : "Also picked from your answers"}
              </h2>
            </header>
            {recs.note && plan ? <p className="notice">{recs.note}</p> : null}
            <div className="rx-picks" data-count={others.length}>
              {others.map((rec) => (
                <PickCard
                  key={rec.product.id}
                  rec={rec}
                  added={added.includes(rec.product.id)}
                  onAdd={canAdd(rec.product.id) ? () => addOn(rec.product.id) : null}
                  inBox={Boolean(plan?.firstBox.includes(rec.product.id))}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ---- Tonight ---- */}
      <section id="tonight" className="rx-sec rx-tonight" aria-labelledby="tonight-title">
        <div className="wrap rx-tonight__grid">
          <header className="rx-tonight__head">
            <p className="label">{no("tonight")} Tonight</p>
            <h2 id="tonight-title" className="h-section">
              {tonight ? `${tonight.lines.length} ${tonight.lines.length === 1 ? "step" : "steps"} tonight` : "Every step is done"}
            </h2>
            {introLine ? <p className="rx-tonight__intro">{introLine}</p> : null}
            <div className="nights no-print" role="group" aria-label="Nights">
              {days.map((d) => {
                const done = doneIn(d) === d.lines.length;
                return (
                  <button
                    key={d.day}
                    type="button"
                    className="night"
                    aria-pressed={d.day === night}
                    aria-label={`Night ${d.day}${done ? ", done" : d.day === tonight?.day ? ", tonight" : ""}`}
                    data-done={done || undefined}
                    data-tonight={d.day === tonight?.day || undefined}
                    onClick={() => setNight(d.day)}
                  >
                    {done ? <Check size={18} strokeWidth={2.2} aria-hidden="true" /> : d.day}
                  </button>
                );
              })}
            </div>
            <p className="rx-tonight__count mono no-print" aria-live="polite">
              {allDone} of {total} steps done this week
            </p>
          </header>

          <div className="rx-tonight__main">
            {days.map((d) => {
              const n = doneIn(d);
              const complete = n === d.lines.length;
              const isTonight = d.day === tonight?.day;
              const after = days.find((x) => x.day > d.day && x.lines.some((l) => !isDone(l))) ?? null;
              return (
                <section key={d.day} id={`night-${d.day}`} className="day" data-off={d.day !== night || undefined}>
                  <header className="day__head">
                    <p className="label">
                      {isTonight ? <span className="no-print">Tonight, </span> : null}
                      <span>
                        {isTonight ? "night" : "Night"} {d.day} of {days.length}
                      </span>
                    </p>
                    <h3 className="h-card">{d.focus || `Night ${d.day}`}</h3>
                  </header>

                  <ol className="nsteps">
                    {d.lines.map((l) => {
                      const Icon = KIND_ICON[l.kind] ?? Moon;
                      const rest = restAfterFirstSentence(l.how);
                      return (
                        <li
                          key={l.id}
                          id={`step-${l.id}`}
                          tabIndex={-1}
                          className="step"
                          data-done={isDone(l) || undefined}
                        >
                          <span className="step__time mono" data-words={!isClock(l.time) || undefined}>
                            {l.time}
                          </span>
                          <span className="step__icon" aria-hidden="true">
                            <Icon size={20} strokeWidth={1.5} />
                          </span>
                          <div className="step__text">
                            <p className="step__what">{l.what}</p>
                            <p className="step__how">{firstSentence(l.how)}</p>
                            <div className="step__more">
                              <Why id={`why-${l.id}`}>
                                {rest ? <p>{rest}</p> : null}
                                <p>
                                  <b>Why</b> {l.because}
                                </p>
                              </Why>
                              {props.goesWith[l.tipId] ? (
                                <span className="step__with">Goes with {props.goesWith[l.tipId]}</span>
                              ) : null}
                            </div>
                          </div>
                          {check(l)}
                        </li>
                      );
                    })}
                  </ol>

                  {complete ? (
                    <div className="day__done no-print">
                      <p className="h-card">
                        {!after && allDone === total ? "All seven nights are done" : `Night ${d.day} is done`}
                      </p>
                      {after ? (
                        <button type="button" className="btn btn--ink btn--small" onClick={() => setNight(after.day)}>
                          Go to night {after.day}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              );
            })}
            {props.tip && allDone > 0 && tonight && props.tip.day !== tonight.day ? (
              <p className="rx-tonight__tip no-print">
                Tomorrow&apos;s tip, night {props.tip.day}, {props.tip.time}: {props.tip.what}
              </p>
            ) : null}
            <p className="rx-tonight__status no-print" role="status">
              {notSaved ? "That tick was not saved. Try again" : ""}
            </p>
          </div>
        </div>

        {next ? (
          <div className="nextbar no-print">
            <p className="nextbar__text">
              <span className="mono">{next.time}</span>
              <span className="nextbar__what">{next.what}</span>
            </p>
            <button type="button" className="btn btn--lime btn--small" onClick={() => void toggle(next.id, true)}>
              Mark it done
            </button>
          </div>
        ) : null}
      </section>

      {/* ---- Your box ---- */}
      <section id="plan" className="rx-box on-ink" aria-labelledby="box-title">
        {plan && advice.kind === "plan" ? (
          <div className="wrap rx-box__grid">
            <div className="rx-box__stage" aria-hidden="true" data-n={inBox.length}>
              {inBox.map((id) => (
                <ProductArt key={id} id={id} decorative sizes="260px" />
              ))}
            </div>
            <div className="rx-box__text">
              <p className="label">{no("plan")} Your box</p>
              <h2 id="box-title" className="h-section">
                The {plan.name} plan
              </h2>
              <p className="rx-box__why">{firstSentence(advice.reason.text)}</p>

              <ul className="checks checks--small rx-box__list">
                {planContents(plan).map((t) => (
                  <li key={t}>
                    <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                    {t}
                  </li>
                ))}
                {chosen.map((x) => (
                  <li key={x.id}>
                    <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                    {x.name}, in your first box
                  </li>
                ))}
              </ul>

              {extras.length ? (
                <ul className="addons no-print">
                  {extras.map((x) => (
                    <li key={x.id}>
                      <label className="addon">
                        <input type="checkbox" checked={added.includes(x.id)} onChange={() => addOn(x.id)} />
                        <span className="addon__box" aria-hidden="true">
                          <Check size={14} strokeWidth={2.2} />
                        </span>
                        <span>
                          Add {x.name}, <span className="mono">{usd(x.price)}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="rx-box__buy">
                <p className="rx-box__total" aria-live="polite">
                  <span>First box</span>
                  <b className="mono">{usd(firstBox)}</b>
                  <span>
                    then <span className="mono">{perMonth(plan.monthlyPrice)}</span>
                    {firstBoxSaving(plan) > 0 ? `, instead of ${usd(firstBoxSeparately(plan))}` : ""}
                  </span>
                </p>
                <Link href={planHref} className="btn btn--lime rx-btn no-print">
                  Start this plan
                  <Arrow />
                </Link>
              </div>
              <p className="rx-box__terms">
                {PLAN_TERMS.join(" · ")} · About {usd(perNight(plan))} a night
              </p>
              <Link href="/#plans" className="textlink rx-box__compare no-print">
                Compare all three plans
              </Link>
            </div>
          </div>
        ) : (
          <div className="wrap rx-box__none">
            <p className="label">{no("plan")} Your box</p>
            <h2 id="box-title" className="h-section">
              No drink plan for now
            </h2>
            {noPlan}
          </div>
        )}
      </section>

      <footer className="res__foot">
        <div className="wrap">
          <div className="res__actions no-print">
            <PrintButton />
            <Link href="/quiz" className="textlink">
              Take the quiz again
            </Link>
          </div>
          <p className="res__writer">
            {view.writerLabel} · {view.total} steps from the approved list
            {props.removed > 0 ? ` · ${props.removed} steps removed by the safety questions` : ""}
          </p>
          <p className="no-print">
            <Link href="/how" className="textlink">
              How this plan was made
            </Link>
          </p>
        </div>
      </footer>
    </article>
  );
}

// One of the other picks: the picture first and large, then the name, one reason, the price.
function PickCard(props: { rec: Recommendation; added: boolean; onAdd: (() => void) | null; inBox: boolean }) {
  const { rec, added, onAdd } = props;
  const p = rec.product;
  const rows = whereInPlan(rec.uses);
  const reason = firstSentence(rec.reason.text);
  return (
    <article className="rx-pick">
      <div className="rx-pick__art" aria-hidden="true">
        <ProductArt id={p.id} decorative sizes="(max-width: 860px) 70vw, 340px" />
      </div>
      <div className="rx-pick__text">
        <div className="rx-pick__name">
          <h3 className="h-card">{p.name}</h3>
          <p className="mono">{usd(p.price)}</p>
        </div>
        <p className="rx-pick__reason">{reason}</p>
        <div className="rx-pick__foot">
          {onAdd ? (
            <button
              type="button"
              className={`btn btn--small no-print ${added ? "btn--ink" : "btn--line"}`}
              aria-pressed={added}
              onClick={onAdd}
            >
              {added ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : null}
              {added ? "In your first box" : "Add to my first box"}
            </button>
          ) : props.inBox ? (
            <p className="rx-pick__in">
              <Check size={16} strokeWidth={2} aria-hidden="true" />
              In your first box
            </p>
          ) : null}
          <Why id={`why-${p.id}`}>
            <p>{p.line}</p>
            {rec.reason.text !== reason ? <p>{rec.reason.text}</p> : null}
            {rows.length ? (
              <ul className="rx-pick__rows">
                {rows.map((r) => (
                  <li key={r.tipId}>
                    <span className="mono">{r.where}</span>
                    <span>{r.what}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Why>
        </div>
      </div>
    </article>
  );
}
