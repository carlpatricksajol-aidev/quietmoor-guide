"use client";

import { useEffect } from "react";

// Records "guide opened" once per browser tab, from the browser, so a server prefetch
// does not count as a visit.
export function OpenBeacon({ guideId }: { guideId: string }) {
  useEffect(() => {
    const key = `opened:${guideId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage can be blocked; one extra event is harmless.
    }
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guideId, type: "guide_opened" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [guideId]);
  return null;
}
