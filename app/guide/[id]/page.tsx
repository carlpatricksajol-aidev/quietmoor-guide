import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GuideNights } from "@/components/GuideNights";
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
    <Suspense
      fallback={
        <div className="wrap wrap--narrow guide guide--loading" role="status">
          <span className="lampdot lampdot--wait" aria-hidden="true" />
          Opening your plan
        </div>
      }
    >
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
    <article className="wrap wrap--narrow guide enter">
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
          <h2>
            <ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />
            Before you start
          </h2>
          {view.safetyLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}

      <GuideNights
        guideId={view.id}
        days={view.days}
        startNight={view.currentNight}
        productName={`${BRAND.name} ${BRAND.product}`}
        hasProduct={view.hasProduct}
        tip={
          next
            ? { day: next.day, what: next.item.what, time: to12(parseTime(next.item.when) ?? 0) }
            : null
        }
      />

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
