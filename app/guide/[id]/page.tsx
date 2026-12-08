import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OpenBeacon } from "@/components/OpenBeacon";
import { Result } from "@/components/Result";
import { renderGuide } from "@/lib/pipeline/7-render";
import { doneItems, tomorrowsTip } from "@/lib/pipeline/8-learn";
import { goesWith, recommend } from "@/lib/pipeline/9-recommend";
import { getStore, isUuid } from "@/lib/store";
import { parseTime, to12 } from "@/lib/time";

export const metadata: Metadata = { title: "Your plan" };

export default function GuidePage({ params }: PageProps<"/guide/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="guide__loading on-tint" role="status">
          <p className="h-section">Opening your plan</p>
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
  const recs = recommend(guide.profile, guide.items); // step 9

  return (
    <>
      <OpenBeacon guideId={view.id} />
      <Result
        view={view}
        recs={recs}
        goesWith={goesWith(recs)}
        removed={guide.removedTipIds.length}
        tip={next ? { day: next.day, what: next.item.what, time: to12(parseTime(next.item.when) ?? 0) } : null}
      />
    </>
  );
}
