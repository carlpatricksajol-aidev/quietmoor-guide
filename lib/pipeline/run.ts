// The whole pipeline, in order. Each numbered file in this folder is one step.
import { TIPS } from "@/lib/library/tips";
import { emptyUsage, hasModelKey, WRITER_MODEL } from "@/lib/model/openrouter";
import type { Draft, RawAnswers, StoredGuide } from "@/lib/types";
import { buildProfile } from "./2-profile";
import { safetyGate } from "./3-safety";
import { selectCandidates } from "./4-select";
import { modelDraft, standInDraft } from "./5-write";
import { checkDraft } from "./6-check";

export type RunOptions = {
  forceStandIn?: boolean; // tests and the no-key path
};

export async function makeGuide(answers: RawAnswers, opts: RunOptions = {}): Promise<StoredGuide> {
  const started = Date.now();
  let useModel = hasModelKey() && !opts.forceStandIn;
  let fallbackReason: string | undefined;
  const usage = emptyUsage();

  const profile = buildProfile(answers); // 2
  const safety = safetyGate(profile, TIPS); // 3
  const candidates = selectCandidates(profile, safety.allowed); // 4

  const fallback = standInDraft(profile, candidates);
  let draft: Draft = fallback; // 5
  let checked: Awaited<ReturnType<typeof checkDraft>> | null = null;
  if (useModel) {
    try {
      draft = await modelDraft(profile, candidates, usage);
      checked = await checkDraft({ draft, profile, candidates, useModel: true, usage }); // 6
    } catch (err) {
      // The customer still gets a plan, and the page says which writer made it.
      console.error("[guide] model path failed, using the stand-in writer:", (err as Error).message);
      useModel = false;
      fallbackReason = "the model call failed";
      draft = fallback;
    }
  }
  checked ??= await checkDraft({ draft, profile, candidates, useModel: false, usage }); // 6
  const { lines, report } = checked;

  const focus: Record<number, string> = {};
  for (const d of fallback.days) focus[d.day] = d.focus;
  for (const d of draft.days) if (d.focus?.trim()) focus[d.day] = d.focus.trim();

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    answers,
    profile,
    title: draft.title.trim() || fallback.title,
    intro: draft.intro.trim() || fallback.intro,
    focus,
    items: lines.map((l) => ({ ...l, id: crypto.randomUUID() })),
    safetyLines: safety.lines,
    removedTipIds: safety.removed.map((t) => t.id),
    writer: useModel ? "model" : "stand-in",
    fallback: fallbackReason,
    model: useModel ? WRITER_MODEL() : null,
    usage: useModel ? usage : null,
    ms: Date.now() - started,
    checks: report,
  };
}
