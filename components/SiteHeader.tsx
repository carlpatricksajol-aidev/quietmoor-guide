"use client";

// The top of every page: on the landing page a one-line announcement, then a white bar with
// the wordmark, three links into the page and the quiz button. Inside the quiz the bar is
// only the wordmark, so nothing pulls the eye from the question. A hairline appears once
// the page has been scrolled.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";

export function HeaderBar({ home = false, inQuiz = false }: { home?: boolean; inQuiz?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
      {home ? (
        <p className="announce no-print">
          <span className="label">Free: your personal 7-night plan</span>
        </p>
      ) : null}
      <header className="site-header no-print" data-scrolled={scrolled || undefined}>
        <div className="wrap site-header__row">
          <Link href="/" className="wordmark" aria-label={`${BRAND.name}, home`}>
            {BRAND.name}
          </Link>
          {inQuiz ? null : (
            <>
              <nav className="site-nav" aria-label="Main">
                <Link href="/#how">How it works</Link>
                <Link href="/#range">The range</Link>
                <Link href="/#plans">Plans</Link>
              </nav>
              <Link href="/quiz" className="btn btn--ink btn--small">
                Take the quiz
              </Link>
            </>
          )}
        </div>
      </header>
    </>
  );
}

// The header for the page being shown. It also tells the stylesheet which kind of page this
// is (the footer is left off inside the quiz), because a page the visitor has left can stay
// in the document, hidden, and must not be mistaken for the one on screen.
export function SiteHeader() {
  const path = usePathname();
  const home = path === "/";
  const inQuiz = path.startsWith("/quiz");
  const inCeo = path === "/ceo" || path.startsWith("/ceo/");
  useEffect(() => {
    document.documentElement.dataset.page = inCeo ? "ceo" : inQuiz ? "quiz" : home ? "home" : "page";
  }, [home, inQuiz, inCeo]);
  // The dashboard has its own frame: the pages down the left, no site header or footer.
  if (inCeo) return null;
  // The quiz draws its own slim bar (wordmark, progress, count), so nothing else is on screen.
  if (inQuiz) return null;
  return <HeaderBar home={home} inQuiz={inQuiz} />;
}
