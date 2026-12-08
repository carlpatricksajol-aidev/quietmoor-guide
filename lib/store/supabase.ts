// Supabase store, through its REST interface with plain fetch (server side only; the
// secret key never reaches the browser). Tables are in supabase/schema.sql.
import type { GuideEvent, GuideItem, StoredGuide } from "@/lib/types";
import { briefOf, type Store } from "./index";

export function supabaseStore(url: string, key: string): Store {
  const base = `${url.replace(/\/$/, "")}/rest/v1`;
  // Supabase has two kinds of server key. The newer secret key ("sb_secret_...") goes in the
  // apikey header only: it is not a JWT, and sending it as a bearer token can be refused.
  // The older service_role key is a JWT and is sent in both.
  const headers: Record<string, string> = {
    apikey: key,
    "content-type": "application/json",
  };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;

  // The database's own reason (for example a missing grant), never the key.
  async function reason(res: Response): Promise<string> {
    try {
      const body = (await res.json()) as { code?: string; message?: string; hint?: string };
      return [body.code, body.message, body.hint].filter(Boolean).join(" | ");
    } catch {
      return "";
    }
  }

  async function send(table: string, rows: unknown): Promise<void> {
    const res = await fetch(`${base}/${table}`, {
      method: "POST",
      headers: { ...headers, prefer: "return=minimal" },
      body: JSON.stringify(rows),
    });
    if (!res.ok) throw new Error(`supabase insert into ${table} failed (${res.status}) ${await reason(res)}`);
  }

  async function get<T>(query: string): Promise<T[]> {
    const res = await fetch(`${base}/${query}`, { headers, cache: "no-store" });
    if (!res.ok) throw new Error(`supabase read failed (${res.status}) ${await reason(res)}`);
    return (await res.json()) as T[];
  }

  return {
    kind: "supabase",

    async saveGuide(g) {
      const profileId = crypto.randomUUID();
      await send("profiles", {
        id: profileId,
        first_name: g.profile.firstName,
        answers: g.answers,
        profile: g.profile,
        created_at: g.createdAt,
      });
      await send("guides", {
        id: g.id,
        profile_id: profileId,
        title: g.title,
        intro: g.intro,
        focus: g.focus,
        safety_lines: g.safetyLines,
        removed_tip_ids: g.removedTipIds,
        writer: g.writer,
        model: g.model,
        usage: g.usage,
        ms: g.ms,
        checks: g.checks,
        created_at: g.createdAt,
      });
      await send(
        "guide_items",
        g.items.map((i, position) => ({
          id: i.id,
          guide_id: g.id,
          day: i.day,
          position,
          tip_id: i.tipId,
          what: i.what,
          at_time: i.when,
          how: i.how,
          because: i.because,
          answer_key: i.answerKey,
        })),
      );
    },

    async getGuide(id) {
      type Row = Record<string, unknown> & { profiles: { answers: unknown; profile: unknown } };
      const rows = await get<Row>(`guides?id=eq.${id}&select=*,profiles(answers,profile)`);
      const row = rows[0];
      if (!row) return null;
      type ItemRow = {
        id: string;
        day: number;
        tip_id: string;
        what: string;
        at_time: string;
        how: string;
        because: string;
        answer_key: GuideItem["answerKey"];
      };
      const items = await get<ItemRow>(`guide_items?guide_id=eq.${id}&order=position.asc`);
      return {
        id: row.id as string,
        createdAt: row.created_at as string,
        answers: row.profiles.answers as StoredGuide["answers"],
        profile: row.profiles.profile as StoredGuide["profile"],
        title: row.title as string,
        intro: row.intro as string,
        focus: row.focus as StoredGuide["focus"],
        items: items.map((i) => ({
          id: i.id,
          day: i.day,
          tipId: i.tip_id,
          what: i.what,
          when: i.at_time,
          how: i.how,
          because: i.because,
          answerKey: i.answer_key,
        })),
        safetyLines: row.safety_lines as string[],
        removedTipIds: row.removed_tip_ids as string[],
        writer: row.writer as StoredGuide["writer"],
        model: (row.model as string | null) ?? null,
        usage: (row.usage as StoredGuide["usage"]) ?? null,
        ms: row.ms as number,
        checks: row.checks as StoredGuide["checks"],
      };
    },

    async logEvent(e) {
      await send("events", {
        id: e.id,
        guide_id: e.guideId,
        item_id: e.itemId,
        type: e.type,
        created_at: e.createdAt,
      });
    },

    async countGuidesSince(iso, upTo) {
      const rows = await get<{ id: string }>(
        `guides?select=id&created_at=gte.${encodeURIComponent(iso)}&limit=${upTo}`,
      );
      return rows.length;
    },

    async overview() {
      type Row = {
        created_at: string;
        writer: StoredGuide["writer"];
        ms: number;
        usage: StoredGuide["usage"];
        checks: StoredGuide["checks"];
        profiles: { answers: StoredGuide["answers"] };
      };
      const [guides, events] = await Promise.all([
        get<Row>("guides?select=created_at,writer,ms,usage,checks,profiles(answers)&order=created_at.desc&limit=5000"),
        get<{ guide_id: string; type: GuideEvent["type"] }>("events?select=guide_id,type&limit=50000"),
      ]);
      return {
        guides: guides.map((r) =>
          briefOf({
            createdAt: r.created_at,
            writer: r.writer,
            ms: r.ms,
            usage: r.usage ?? null,
            checks: r.checks,
            answers: r.profiles.answers,
          }),
        ),
        events: events.map((e) => ({ guideId: e.guide_id, type: e.type })),
      };
    },

    async listEvents(guideId) {
      type Row = { id: string; guide_id: string; item_id: string | null; type: GuideEvent["type"]; created_at: string };
      const rows = await get<Row>(`events?guide_id=eq.${guideId}&order=created_at.asc`);
      return rows.map((r) => ({
        id: r.id,
        guideId: r.guide_id,
        itemId: r.item_id,
        type: r.type,
        createdAt: r.created_at,
      }));
    },
  };
}
