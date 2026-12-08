"use client";

// "See what you get": pick a problem, see the plan it leads to. One made-up customer per
// problem. Their own sentence in the speech bubble, their plan on the phone (a small copy of
// the real guide screen), and the products and plan the rules match to them beside it.
// Everything shown is worked out on the server by lib/showcase.ts and handed in; this file
// only shows one customer at a time.
// The list of problems is the control (tabs). It also moves on by itself every five seconds
// while it is on screen, holds while the pointer or the focus is inside, rests after a
// manual choice and then carries on, and never moves when the visitor asked for reduced
// motion. A sideways swipe on the phone steps on touch screens.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  BedDouble,
  Check,
  Clock3,
  Coffee,
  Lamp,
  Laptop,
  Moon,
  MoonStar,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  type LucideIcon,
} from "lucide-react";
import { FloatField } from "@/components/FloatField";
import { ProductArt } from "@/components/ProductArt";
import { QuizCta } from "@/components/QuizCta";
import { BRAND } from "@/lib/brand";
import type { RowKind, ShowSlide } from "@/lib/showcase";

const EVERY_MS = 5000; // time each example stays up
const REST_MS = 8000; // pause after someone picks one themselves

const KIND_ICON: Record<RowKind, LucideIcon> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  wind_down: Lamp,
  bedtime: BedDouble,
  night: Moon,
  product: Coffee,
};

// One icon per problem on the list. Anything not named here gets the moon.
const TOPIC_ICON: Partial<Record<ShowSlide["topic"], LucideIcon>> = {
  work_stress: Laptop,
  phone: Smartphone,
  night_shift: MoonStar,
  stay_asleep: Clock3,
};

const NIGHTS = [1, 2, 3, 4, 5, 6, 7];

// "a", "a and b", "a, b and c".
const listOf = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function ResultsCarousel({ slides }: { slides: ShowSlide[] }) {
  const [at, setAt] = useState(0);
  const [was, setWas] = useState(-1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [held, setHeld] = useState(false); // pointer over it, or focus inside
  const [seen, setSeen] = useState(false); // on screen
  const [upright, setUpright] = useState(true); // the list stands as a column (desktop)
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const now = useRef(0);
  const restUntil = useRef(0);
  const n = slides.length;

  const go = useCallback(
    (to: number, by: 1 | -1, manual: boolean) => {
      if (manual) restUntil.current = Date.now() + REST_MS;
      const next = ((to % n) + n) % n;
      if (next === now.current) return;
      setDir(by);
      setWas(now.current);
      now.current = next;
      setAt(next);
    },
    [n],
  );

  // Moves on by itself only while it is on screen and nobody is using it.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.35 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || held) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() < restUntil.current) return;
      go(now.current + 1, 1, false);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [seen, held, go]);

  // On phones the list is a row of pills that scrolls sideways.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 961px)");
    const set = () => setUpright(wide.matches);
    set();
    wide.addEventListener("change", set);
    return () => wide.removeEventListener("change", set);
  }, []);
  // Keep the chosen pill in view inside its own row (never scrolls the page).
  useEffect(() => {
    const row = list.current;
    const tab = tabs.current[at];
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    const left = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    row.scrollTo({ left, behavior: "smooth" });
  }, [at]);

  const onTabKey = (ev: KeyboardEvent<HTMLButtonElement>) => {
    const move =
      ev.key === "ArrowDown" || ev.key === "ArrowRight" ? 1 : ev.key === "ArrowUp" || ev.key === "ArrowLeft" ? -1 : 0;
    let to = at;
    if (move) to = (at + move + n) % n;
    else if (ev.key === "Home") to = 0;
    else if (ev.key === "End") to = n - 1;
    else return;
    ev.preventDefault();
    go(to, move === -1 || (move === 0 && to < at) ? -1 : 1, true);
    tabs.current[to]?.focus();
  };

  const down = (ev: PointerEvent) => {
    if (ev.pointerType === "touch") swipe.current = { x: ev.clientX, y: ev.clientY };
  };
  const up = (ev: PointerEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from) return;
    const dx = ev.clientX - from.x;
    const dy = ev.clientY - from.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1, true);
  };

  // The two floating pieces: the night count, and the clock time of this customer's drink.
  const blend = slides[at].rows.find((r) => r.kind === "product") ?? slides[at].rows[0];

  return (
    <div
      ref={root}
      className="see"
      data-dir={dir}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      <div className="see__grid">
        <div className="see__pick">
          <div
            ref={list}
            className="see__tabs"
            role="tablist"
            aria-label="Examples, by what keeps people up"
            aria-orientation={upright ? "vertical" : "horizontal"}
          >
            {slides.map((s, i) => {
              const Icon = TOPIC_ICON[s.topic] ?? Moon;
              return (
                <button
                  key={s.key}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`see-tab-${s.key}`}
                  aria-controls={`see-plan-${s.key}`}
                  aria-selected={i === at}
                  tabIndex={i === at ? 0 : -1}
                  className="see__tab"
                  onClick={() => go(i, i >= at ? 1 : -1, true)}
                  onKeyDown={onTabKey}
                >
                  <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
                  <span>{s.tab}</span>
                  <i className="see__dot" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="see__bubbles">
            {slides.map((s, i) => (
              <figure
                key={s.key}
                className="swap bubble"
                data-on={i === at || undefined}
                data-was={i === was || undefined}
                inert={i !== at}
              >
                <blockquote>&ldquo;{s.quote}&rdquo;</blockquote>
                <figcaption>{s.name}, a made-up example</figcaption>
              </figure>
            ))}
          </div>
        </div>

        <FloatField className="see__stage">
          <i className="see__disc" aria-hidden="true" />
          <div className="phone" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (swipe.current = null)}>
            <i className="phone__notch" aria-hidden="true" />
            <div className="phone__screen">
              {slides.map((s, i) => (
                <div
                  key={s.key}
                  role="tabpanel"
                  id={`see-plan-${s.key}`}
                  aria-labelledby={`see-tab-${s.key}`}
                  className="swap pscreen"
                  data-on={i === at || undefined}
                  data-was={i === was || undefined}
                  inert={i !== at}
                >
                  <p className="pscreen__brand">{BRAND.name}</p>
                  <p className="pscreen__title">{s.name}&rsquo;s seven nights</p>
                  <p className="sr-only">Night 1 of 7</p>
                  <ol className="pscreen__nights" aria-hidden="true">
                    {NIGHTS.map((d) => (
                      <li key={d} data-on={d === 1 || undefined}>
                        {d}
                      </li>
                    ))}
                  </ol>
                  <ol className="pscreen__rows">
                    {s.rows.map((r, k) => {
                      const Icon = KIND_ICON[r.kind];
                      return (
                        <li key={r.tipId}>
                          <span className="pscreen__icon" aria-hidden="true">
                            <Icon size={17} strokeWidth={1.5} />
                          </span>
                          <span className="pscreen__step">
                            <span className="mono">{r.time}</span>
                            {r.what}
                          </span>
                          <i className="pscreen__check" data-done={k === 0 || undefined} aria-hidden="true">
                            {k === 0 ? <Check size={13} strokeWidth={2.4} /> : null}
                          </i>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="pscreen__ring mono">
                    <svg viewBox="0 0 36 36" aria-hidden="true">
                      <circle className="ring__track" cx="18" cy="18" r="15" />
                      <circle
                        className="ring__on"
                        cx="18"
                        cy="18"
                        r="15"
                        pathLength={s.total}
                        strokeDasharray={`1 ${s.total}`}
                      />
                    </svg>
                    <span>1 of {s.total}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="see__pieces" aria-hidden="true">
            <span className="orb see__orb see__orb--night">
              <span className="float">
                <span className="chiplet chiplet--night mono">Night 1 of 7</span>
              </span>
            </span>
            <span className="orb see__orb see__orb--time">
              <span className="float">
                <span className="chiplet mono">{blend.time}</span>
              </span>
            </span>
          </div>
        </FloatField>

        <div className="see__match">
          <p className="label">Their match</p>
          <div className="see__matches">
            {slides.map((s, i) => (
              <div
                key={s.key}
                className="swap match"
                data-on={i === at || undefined}
                data-was={i === was || undefined}
                inert={i !== at}
              >
                <ul className="match__shelf" aria-hidden="true">
                  {s.picks.map((p) => (
                    <li key={p.id}>
                      <ProductArt id={p.id} decorative sizes="(min-width: 961px) 180px, 120px" />
                    </li>
                  ))}
                </ul>
                <p className="match__names">{listOf(s.picks.map((p) => p.name))}</p>
                {s.plan ? (
                  <p className="match__plan">
                    {s.plan.name} plan <span className="mono">{s.plan.price}</span>
                  </p>
                ) : s.note ? (
                  <p className="match__plan match__plan--note">{s.note}</p>
                ) : null}
              </div>
            ))}
          </div>
          <QuizCta />
        </div>
      </div>

      <p className="see__note">Made-up examples, worked out by the same code as your plan.</p>
    </div>
  );
}
