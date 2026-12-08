"use client";

// A stage for the floating components (hero, collage, closing band). The pieces themselves
// are plain markup placed and animated in CSS, so the picture is whole with no script.
// This wrapper only does two small things:
//   - pauses the float loops while the stage is off screen (saves battery);
//   - on a desktop pointer, sets --px / --py (-1 to 1) so the pieces can shift a few
//     pixels against the pointer. Off for touch and for reduced motion.
import { useEffect, useRef, type ReactNode } from "react";

export function FloatField({
  className,
  parallax = false,
  children,
}: {
  className?: string;
  parallax?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let seen = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        seen = entry.isIntersecting;
        el.toggleAttribute("data-paused", !seen);
      },
      { rootMargin: "120px" },
    );
    io.observe(el);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!parallax || calm || !fine) return () => io.disconnect();

    let frame = 0;
    const move = (ev: PointerEvent) => {
      if (!seen || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width - 0.5) * 2));
        const y = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height - 0.5) * 2));
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", move);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [parallax]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
