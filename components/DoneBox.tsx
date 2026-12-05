"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

// A tick on one step. The tick is stored as an event (step 8), then the page is refreshed
// so the count and the next tip follow.
export function DoneBox(props: { guideId: string; itemId: string; done: boolean; label: string }) {
  const router = useRouter();
  const [done, setDone] = useState(props.done);
  const [, startTransition] = useTransition();

  async function toggle(next: boolean) {
    setDone(next);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          guideId: props.guideId,
          itemId: props.itemId,
          type: next ? "item_done" : "item_undone",
        }),
      });
      if (!res.ok) throw new Error("not saved");
      startTransition(() => router.refresh());
    } catch {
      setDone(!next);
    }
  }

  return (
    <label className="done">
      <input
        type="checkbox"
        checked={done}
        onChange={(e) => void toggle(e.target.checked)}
        aria-label={`Done: ${props.label}`}
      />
      <span aria-hidden="true">Done</span>
    </label>
  );
}
