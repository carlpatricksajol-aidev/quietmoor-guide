// Where guides and events live. Supabase (Postgres) when its two env vars are set,
// otherwise one JSON file under .data/ so the app runs locally with nothing to set up.
import type { GuideEvent, StoredGuide } from "@/lib/types";
import { fileStore } from "./file";
import { supabaseStore } from "./supabase";

export type Store = {
  kind: "supabase" | "file";
  saveGuide(g: StoredGuide): Promise<void>;
  getGuide(id: string): Promise<StoredGuide | null>;
  logEvent(e: GuideEvent): Promise<void>;
  listEvents(guideId: string): Promise<GuideEvent[]>;
  // How many guides were made since this moment, counted no higher than `upTo`.
  countGuidesSince(iso: string, upTo: number): Promise<number>;
};

export function getStore(): Store {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? supabaseStore(url, key) : fileStore();
}

export const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
