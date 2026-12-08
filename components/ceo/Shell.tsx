"use client";

// The frame of the CEO dashboard: the six pages down the left, the page's name and the
// period at the top, and the data every page reads. The period is kept here so it stays
// the same when the page changes.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ClipboardList, Megaphone, Package, Receipt, Repeat, Sun } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { dayLong } from "@/lib/ceo/format";
import type { Live } from "@/lib/ceo/live";
import type { Cohort, Day } from "@/lib/ceo/sample";

export type Period = 7 | 30 | 90;

type Ctx = { days: Day[]; cohorts: Cohort[]; live: Live | null; period: Period; yesterday: Day };
const CeoContext = createContext<Ctx | null>(null);
export function useCeo(): Ctx {
  const c = useContext(CeoContext);
  if (!c) throw new Error("useCeo outside the dashboard");
  return c;
}

const PAGES = [
  { href: "/ceo", name: "Today", ask: "Did we make money yesterday?", Icon: Sun, period: false },
  { href: "/ceo/pnl", name: "Profit and loss", ask: "Where did every dollar go?", Icon: Receipt, period: true },
  { href: "/ceo/growth", name: "Growth", ask: "What does a new customer cost?", Icon: Megaphone, period: true },
  { href: "/ceo/subscribers", name: "Subscribers", ask: "Are people staying?", Icon: Repeat, period: true },
  { href: "/ceo/products", name: "Products", ask: "What sells, and what does it earn?", Icon: Package, period: true },
  { href: "/ceo/quiz", name: "Quiz", ask: "Is the quiz turning visitors into customers?", Icon: ClipboardList, period: true },
] as const;

export function Shell({
  days,
  cohorts,
  live,
  children,
}: {
  days: Day[];
  cohorts: Cohort[];
  live: Live | null;
  children: ReactNode;
}) {
  const path = usePathname();
  const [period, setPeriod] = useState<Period>(30);
  const page = PAGES.find((p) => p.href === path) ?? PAGES[0];
  const yesterday = days[days.length - 1];
  const value = useMemo(() => ({ days, cohorts, live, period, yesterday }), [days, cohorts, live, period, yesterday]);

  return (
    <CeoContext.Provider value={value}>
      <div className="cx">
        <aside className="cx-side">
          <div className="cx-side__top">
            <Link href="/ceo" className="cx-side__mark">
              {BRAND.name}
            </Link>
            <span className="cx-side__role">CEO view</span>
          </div>
          <nav className="cx-nav" aria-label="Dashboard pages">
            {PAGES.map(({ href, name, Icon }) => (
              <Link key={href} href={href} aria-current={href === page.href ? "page" : undefined}>
                <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                <span>{name}</span>
              </Link>
            ))}
          </nav>
          <div className="cx-side__foot">
            <p>
              <b>Sample store.</b> {BRAND.name} is a made-up brand, so its sales, costs and subscribers are sample
              numbers. Figures marked Live are counted from this demo&rsquo;s own database.
            </p>
            <Link href="/" className="cx-side__back">
              <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              Back to the site
            </Link>
          </div>
        </aside>

        <div className="cx-main">
          <header className="cx-top">
            <div>
              <h1 className="cx-top__h">{page.ask}</h1>
              <p className="cx-top__sub">
                {page.name} <i aria-hidden="true" /> through {dayLong(yesterday.date)} <i aria-hidden="true" />{" "}
                <span className="cx-chip">Sample data</span>
              </p>
            </div>
            {page.period ? (
              <div className="cx-seg" role="group" aria-label="Period">
                {([7, 30, 90] as Period[]).map((p) => (
                  <button key={p} type="button" aria-pressed={p === period} onClick={() => setPeriod(p)}>
                    {p} days
                  </button>
                ))}
              </div>
            ) : null}
          </header>
          <div className="cx-body" key={page.href}>
            {children}
          </div>
        </div>
      </div>
    </CeoContext.Provider>
  );
}
