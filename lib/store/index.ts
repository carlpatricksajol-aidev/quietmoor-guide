// Where guides and events live. Supabase (Postgres) when its two env vars are set,
// otherwise one JSON file under .data/ so the app runs locally with nothing to set up.
import type { EventType, GuideEvent, StoredGuide } from "@/lib/types";
import { fileStore } from "./file";
import { supabaseStore } from "./supabase";

// What the dashboard's "live" figures are counted from: no names, no free text, no guide lines.
export type GuideBrief = Pick<StoredGuide, "createdAt" | "writer" | "ms" | "usage" | "checks"> & {
  goal: StoredGuide["answers"]["goal"];
  safetyYes: boolean;
};
export type Overview = { guides: GuideBrief[]; events: { guideId: string; type: EventType }[] };

export const briefOf = (g: Pick<StoredGuide, "createdAt" | "writer" | "ms" | "usage" | "checks" | "answers">): GuideBrief => ({
  createdAt: g.createdAt,
  writer: g.writer,
  ms: g.ms,
  usage: g.usage,
  checks: g.checks,
  goal: g.answers.goal,
  safetyYes: Boolean(g.answers.pregnant || g.answers.medication || g.answers.condition),
});

export type Store = {
  kind: "supabase" | "file";
  saveGuide(g: StoredGuide): Promise<void>;
  getGuide(id: string): Promise<StoredGuide | null>;
  logEvent(e: GuideEvent): Promise<void>;
  listEvents(guideId: string): Promise<GuideEvent[]>;
  // How many guides were made since this moment, counted no higher than `upTo`.
  countGuidesSince(iso: string, upTo: number): Promise<number>;
  // Every guide and event, cut down to what can be counted.
  overview(): Promise<Overview>;
};

export function getStore(): Store {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? supabaseStore(url, key) : fileStore();
}

export const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
