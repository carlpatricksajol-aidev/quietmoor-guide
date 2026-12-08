import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Shell } from "@/components/ceo/Shell";
import { summarise, type Live } from "@/lib/ceo/live";
import { buildCohorts, buildDays } from "@/lib/ceo/sample";
import { getStore } from "@/lib/store";
import "../styles/ceo.css";

export const metadata: Metadata = {
  title: "CEO dashboard",
  description: "A work sample: the daily profit and loss and the CEO view for a made-up brand, on sample numbers.",
};

export default function CeoLayout({ children }: LayoutProps<"/ceo">) {
  return (
    <Suspense fallback={<p className="cx-wait">Adding up yesterday</p>}>
      <Load>{children}</Load>
    </Suspense>
  );
}

// The numbers are worked out on each request: the sample store runs up to yesterday, and
// the live figures are read from the database.
async function Load({ children }: { children: ReactNode }) {
  await connection();
  const now = Date.now();
  const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
  const all = buildDays(yesterday);
  let live: Live | null = null;
  try {
    live = summarise(await getStore().overview(), now);
  } catch {
    live = null; // the page says the live figures could not be read
  }
  return (
    <Shell days={all.slice(-181)} cohorts={buildCohorts(all)} live={live}>
      {children}
    </Shell>
  );
}
