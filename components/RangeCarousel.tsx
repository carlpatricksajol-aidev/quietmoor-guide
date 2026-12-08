"use client";

// The range, one product per slide, edge to edge: the cutout large on the blue field, what
// it is, where it sits in a plan, which answers pick it, and its price on one aligned line.
// The slides come from lib/showcase.ts (built from the catalogue and the rules). Thumbnails,
// arrows, the left and right keys and a swipe all step it; it never moves by itself.
// A link to /#range-<product id> opens that product's slide.
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ListChecks, MessageCircleQuestion } from "lucide-react";
import { ProductArt } from "@/components/ProductArt";
import { QuizCta } from "@/components/QuizCta";
import { IN_USE } from "@/lib/photos";
import type { RangeSlide } from "@/lib/showcase";

const EVERY_MS = 2500; // time each product stays up
const REST_MS = 8000; // pause after someone clicks, taps or uses the keys

export function RangeCarousel({ slides }: { slides: RangeSlide[] }) {
  const [at, setAt] = useState(0);
  const [was, setWas] = useState(-1);
  const [dir, setDir] = useState<1 | -1>(1);
  const root = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const n = slides.length;

  const now = useRef(0);
  const restUntil = useRef(0); // after a manual move the carousel waits before moving by itself again
  const [held, setHeld] = useState(false); // pointer over it, or focus inside
  const [seen, setSeen] = useState(false); // on screen
  const go = useCallback(
    (to: number, manual = true) => {
      if (manual) restUntil.current = Date.now() + REST_MS;
      const next = ((to % n) + n) % n;
      if (next === now.current) return;
      // Stepping past either end wraps round, and still moves the way the arrow points.
      setDir(to > now.current ? 1 : -1);
      setWas(now.current);
      now.current = next;
      setAt(next);
    },
    [n],
  );

  // Moves to the next product by itself while it is on screen and nobody is using it.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.4 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || held) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() < restUntil.current) return;
      go(now.current + 1, false);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [seen, held, go]);

  // /#range-day-blend opens the Day Blend slide and brings the section into view.
  useEffect(() => {
    const fromHash = () => {
      const m = /^#range-([a-z-]+)$/.exec(window.location.hash);
      if (!m) return;
      const i = slides.findIndex((s) => s.id === m[1]);
      if (i < 0) return;
      go(i);
      root.current?.scrollIntoView({ block: "start" });
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [go, slides]);

  const onKey = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === "ArrowRight") go(at + 1);
    else if (ev.key === "ArrowLeft") go(at - 1);
    else return;
    ev.preventDefault();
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
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
  };

  return (
    <div
      ref={root}
      className="rangec"
      data-dir={dir}
      role="group"
      aria-roledescription="carousel"
      aria-label="The range, one product at a time"
      onKeyDown={onKey}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      <div className="rangec__stage" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (swipe.current = null)}>
        <div className="rangec__field on-blue" aria-hidden="true" />
        {slides.map((s, i) => (
          <div
            key={s.id}
            className="rslide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${s.name}, ${i + 1} of ${n}`}
            data-on={i === at || undefined}
            data-was={i === was || undefined}
            inert={i !== at}
          >
            <div className="rslide__art">
              <ProductArt id={s.id} sizes="(min-width: 960px) 34vw, 70vw" />
              <ul className="rslide__chips" aria-hidden="true">
                {s.chips.map((c) => (
                  <li key={c} className="chiplet mono">
                    <span className="float">{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rslide__text">
              <p className="label">
                The range <span>{i + 1} / {n}</span>
              </p>
              <h3 className="h-hero">{s.name}</h3>
              <p className="rslide__line">{s.line}</p>
              <ul className="rslide__facts">
                <li>
                  <ListChecks size={22} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    <b>In your plan:</b> {s.steps.join(", ")}
                  </span>
                </li>
                <li>
                  <MessageCircleQuestion size={22} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    <b>Picked when:</b> {s.pickedWhen}
                  </span>
                </li>
              </ul>
              <div className="rslide__buy">
                <p className="rslide__price mono">
                  <span>{s.once}</span>
                  {s.onPlan ? <span>{s.onPlan}</span> : null}
                </p>
                <div className="rslide__cta">
                  <QuizCta />
                  <Link href="/#plans" className="textlink">
                    See plans
                  </Link>
                </div>
              </div>
              <Image className="rslide__photo" src={IN_USE[s.id].src} alt={IN_USE[s.id].alt} sizes="(min-width: 960px) 220px, 40vw" />
            </div>
          </div>
        ))}
      </div>

      <div className="wrap rangec__strip">
        <ul className="rangec__thumbs">
          {slides.map((s, i) => (
            <li key={s.id}>
              <button type="button" className="rthumb" aria-current={i === at ? "true" : undefined} onClick={() => go(i)}>
                <span className="rthumb__art" aria-hidden="true">
                  <ProductArt id={s.id} decorative sizes="72px" />
                </span>
                <span className="rthumb__name">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="rangec__arrows">
          <button type="button" className="roundbtn" aria-label="Previous product" onClick={() => go(at - 1)}>
            <ArrowLeft size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button type="button" className="roundbtn" aria-label="Next product" onClick={() => go(at + 1)}>
            <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
