// POST /api/events: step 8, what the customer did with their guide.
import { getStore, isUuid } from "@/lib/store";
import type { EventType } from "@/lib/types";

const TYPES: EventType[] = ["guide_opened", "item_done", "item_undone"];

export async function POST(request: Request) {
  let body: { guideId?: unknown; itemId?: unknown; type?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const { guideId, itemId, type } = body;
  if (typeof guideId !== "string" || !isUuid(guideId)) {
    return Response.json({ error: "unknown guide" }, { status: 400 });
  }
  if (typeof type !== "string" || !TYPES.includes(type as EventType)) {
    return Response.json({ error: "unknown event" }, { status: 400 });
  }

  const store = getStore();
  const guide = await store.getGuide(guideId);
  if (!guide) return Response.json({ error: "unknown guide" }, { status: 404 });

  let item: string | null = null;
  if (type !== "guide_opened") {
    if (typeof itemId !== "string" || !guide.items.some((i) => i.id === itemId)) {
      return Response.json({ error: "unknown line" }, { status: 400 });
    }
    item = itemId;
  }

  await store.logEvent({
    id: crypto.randomUUID(),
    guideId,
    itemId: item,
    type: type as EventType,
    createdAt: new Date().toISOString(),
  });
  return Response.json({ ok: true });
}
