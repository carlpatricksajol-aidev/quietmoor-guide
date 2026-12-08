// Local store: .data/store.json. For running on one machine only.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { GuideEvent, StoredGuide } from "@/lib/types";
import { briefOf, type Store } from "./index";

type Data = { guides: StoredGuide[]; events: GuideEvent[] };

const dir = () => process.env.DATA_DIR || path.join(process.cwd(), ".data");
const file = () => path.join(dir(), "store.json");

async function read(): Promise<Data> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Data;
  } catch {
    return { guides: [], events: [] };
  }
}

// Writes go one at a time, to a temp file first, so a crash never leaves half a file.
let queue: Promise<unknown> = Promise.resolve();
function change(fn: (d: Data) => void): Promise<void> {
  const run = queue.then(async () => {
    const data = await read();
    fn(data);
    await mkdir(dir(), { recursive: true });
    const tmp = `${file()}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 1), "utf8");
    await rename(tmp, file());
  });
  queue = run.catch(() => undefined);
  return run;
}

export function fileStore(): Store {
  return {
    kind: "file",
    saveGuide: (g) => change((d) => void d.guides.push(g)),
    getGuide: async (id) => (await read()).guides.find((g) => g.id === id) ?? null,
    logEvent: (e) => change((d) => void d.events.push(e)),
    listEvents: async (guideId) => (await read()).events.filter((e) => e.guideId === guideId),
    countGuidesSince: async (iso, upTo) =>
      Math.min(upTo, (await read()).guides.filter((g) => g.createdAt >= iso).length),
    overview: async () => {
      const d = await read();
      return { guides: d.guides.map(briefOf), events: d.events.map((e) => ({ guideId: e.guideId, type: e.type })) };
    },
  };
}
