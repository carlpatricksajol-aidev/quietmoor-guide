// POST /api/guide: quiz answers in, a stored guide's id out.
import { readQuiz } from "@/lib/pipeline/1-quiz";
import { makeGuide } from "@/lib/pipeline/run";
import { allow } from "@/lib/rate-limit";
import { getStore } from "@/lib/store";

export async function POST(request: Request) {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(who)) {
    return Response.json(
      { errors: ["Too many plans from this connection. Try again in a few minutes"] },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ errors: ["The quiz answers did not arrive"] }, { status: 400 });
  }

  const quiz = readQuiz(body); // step 1
  if (!quiz.ok) return Response.json({ errors: quiz.errors }, { status: 400 });

  try {
    const guide = await makeGuide(quiz.answers); // steps 2 to 6
    await getStore().saveGuide(guide);
    return Response.json({ id: guide.id });
  } catch (err) {
    console.error("[guide] failed:", (err as Error).message);
    return Response.json({ errors: ["Your plan could not be made. Try again"] }, { status: 500 });
  }
}
