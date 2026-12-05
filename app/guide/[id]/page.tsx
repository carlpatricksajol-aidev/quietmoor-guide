import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DoneBox } from "@/components/DoneBox";
import { OpenBeacon } from "@/components/OpenBeacon";
import { PrintButton } from "@/components/PrintButton";
import { BRAND } from "@/lib/brand";
import { renderGuide } from "@/lib/pipeline/7-render";
import { doneItems, tomorrowsTip } from "@/lib/pipeline/8-learn";
import { getStore, isUuid } from "@/lib/store";
import { parseTime, to12 } from "@/lib/time";

export const metadata: Metadata = { title: "Your plan" };

export default function GuidePage({ params }: PageProps<"/guide/[id]">) {
  return (
    <Suspense fallback={<div className="wrap wrap--narrow guide guide--loading">Opening your plan</div>}>
      <Guide params={params} />
    </Suspense>
  );
}

async function Guide({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const store = getStore();
  const guide = await store.getGuide(id);
  if (!guide) notFound();

  const done = doneItems(await store.listEvents(id)); // step 8
  const view = renderGuide(guide, done); // step 7
  const next = tomorrowsTip(guide, done);

  return (
    <article className="wrap wrap--narrow guide">
      <OpenBeacon guideId={view.id} />

      <header className="guide__head">
        <p className="guide__brand">
          {BRAND.name} · {BRAND.product}
        </p>
        <h1>{view.title}</h1>
        <p className="guide__meta">
          Up {view.wake} · Lights out {view.bed} · Made {view.made}
        </p>
        <p className="guide__intro">{view.intro}</p>
      </header>

      {view.safetyLines.length > 0 && (
        <section className="guide__safety" aria-label="Before you start">
          <h2>Before you start</h2>
          {view.safetyLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}

      {next && (
        <section className="guide__next no-print" aria-label="Next step">
          <p className="guide__next-label">
            {view.doneCount === 0 ? "Start here" : "Tomorrow's tip"} · Night {next.day}
          </p>
          <p className="guide__next-what">{next.item.what}</p>
          <p className="guide__next-how">
            {to12(parseTime(next.item.when) ?? 0)}. {next.item.how}
          </p>
          <p className="guide__next-count">
            {view.doneCount} of {view.total} steps done
          </p>
        </section>
      )}

      {view.days.map((day) => (
        <section key={day.day} className="day">
          <h2>
            <span className="day__n">Night {day.day}</span>
            <span className="day__focus">{day.focus}</span>
          </h2>
          <ol className="rail">
            {day.lines.map((l) => (
              <li key={l.id} className="rail__row">
                <span className="rail__time">{l.time}</span>
                <div className="rail__body">
                  <div className="rail__top">
                    <p className="rail__what">{l.what}</p>
                    <DoneBox guideId={view.id} itemId={l.id} done={l.done} label={l.what} />
                  </div>
                  <p className="rail__how">{l.how}</p>
                  <p className="rail__why">
                    <span className="rail__why-label">Why</span> {l.because}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <footer className="guide__foot">
        <div className="guide__actions no-print">
          <PrintButton />
          <Link href="/quiz" className="btn btn--quiet">
            Take the quiz again
          </Link>
        </div>
        <p className="guide__writer">
          {view.writerLabel} · {view.total} steps from the approved list
          {guide.removedTipIds.length > 0
            ? ` · ${guide.removedTipIds.length} steps removed by the safety questions`
            : ""}
        </p>
        <p className="guide__writer no-print">
          <Link href="/how">How this plan was made</Link>
        </p>
      </footer>
    </article>
  );
}
