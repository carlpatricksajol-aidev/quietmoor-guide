import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { TIPS } from "@/lib/library/tips";
import { STEPS } from "@/lib/quiz/questions";

export const metadata: Metadata = { title: "How it is built" };

const PIPELINE: { title: string; file: string; text: string; model?: true }[] = [
  {
    title: "Quiz",
    file: "lib/pipeline/1-quiz.ts",
    text: `${STEPS.length} screens: what they want, a bad night in their own words, their clock, what keeps them up, what they tried, caffeine, food limits, why they bought, and three safety questions. This step only refuses bad input. It does not interpret anything.`,
  },
  {
    title: "Profile",
    file: "lib/pipeline/2-profile.ts",
    text: "The answers become one typed record. Clock times become numbers the later steps can do sums with. The customer's own sentences are kept word for word, because the guide will quote them.",
  },
  {
    title: "Safety gate",
    file: "lib/pipeline/3-safety.ts",
    text: `Plain code, no model. A yes on pregnancy, medication or a diagnosed condition removes every step marked unsafe for that answer, including ${BRAND.product} itself, and attaches a fixed line that sends the customer to their doctor. The writer never sees the removed steps, and step 6 rejects any line that brings one back.`,
  },
  {
    title: "Select, don't invent",
    file: "lib/pipeline/4-select.ts",
    text: `The advice comes from an approved list of ${TIPS.length} steps, each with the answers it fits and a time rule such as "45 minutes before lights out". Code scores the list against the profile, keeps up to 14 and works out each one's clock time in this customer's day. The writer personalises this list. It cannot add to it.`,
  },
  {
    title: "Write",
    model: true,
    file: "lib/pipeline/5-write.ts",
    text: "The model writes seven nights as structured output. Every line has what to do, when, how, and because: the answer it came from, quoted where the answer was free text. The clock time is never the model's to choose; it is set from step 4.",
  },
  {
    title: "Check",
    model: true,
    file: "lib/pipeline/6-check.ts",
    text: "Code rules first: the step was selected for this customer, the reason contains that answer's words or times, no claim or amount, every time and number in the line comes from the approved step or the customer's own answers, and the time is inside their day. Then the swap test by a second, cheaper model: would this line be equally true for a different customer, and does it add anything the approved step does not say? A line that fails is rewritten once. If it fails again it is replaced by the approved wording of the same step, so a failed line costs some personal detail but never a step of the plan.",
  },
  {
    title: "Render",
    file: "lib/pipeline/7-render.ts",
    text: "The checked lines go into one branded page: nights in order, steps in clock order from the moment the customer gets up. The same page prints as a clean document, so Save as PDF needs no extra service.",
  },
  {
    title: "Learn",
    file: "lib/pipeline/8-learn.ts",
    text: "Opening the guide and ticking a step are stored as events. The next tip is picked from what is not done yet. The same events are what a daily-tips feature would read next.",
  },
  {
    title: "Recommend",
    file: "lib/pipeline/9-recommend.ts",
    text: "Plain code, no model. Each product in the range goes with certain approved steps and certain answers; a product is recommended only when one of its steps is in this customer's plan or one of their answers points to it, and the page shows that answer as the reason. After a safety yes, nothing you eat or drink is recommended. The plan suggestion uses the same rules, so after a safety yes no drink plan is offered either.",
  },
];

export default function HowPage() {
  return (
    <>
      <header className="pagehead on-tint">
        <div className="wrap">
          <h1 className="h-hero">How a quiz becomes a guide</h1>
          <p className="lede">
            Nine steps. Two of them use a model. The other seven are code, because safety, facts, clock times
            and what gets recommended should not depend on what a model decides to write.
          </p>
        </div>
      </header>

      <section className="section">
        <div className="wrap">
          <ol className="pipe">
            {PIPELINE.map((s, i) => (
              <li key={s.file}>
                <span className="pipe__n" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="pipe__body">
                  <h2 className="h-card">
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.title}
                  </h2>
                  <p className="pipe__kind" data-model={s.model || undefined}>
                    {s.model ? "Code and a model" : "Code"}
                  </p>
                  <p className="pipe__text">{s.text}</p>
                  <p className="pipe__file mono">{s.file}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section on-ink">
        <div className="wrap real">
          <h2 className="h-section">What is real here and what is not</h2>
          <div className="prose">
            <p>
              The pipeline, the checks, the storage and the tests are real and run on every quiz. The stack is
              Next.js, Postgres on Supabase, and Claude through OpenRouter.
            </p>
            <p>
              The brand, the products, their prices and plans, and the {TIPS.length} steps in the approved list are
              made up for this sample, and the photographs were made with an image model. Nothing is sold: the
              order page shows a summary and stops. The steps are ordinary
              sleep-routine basics and have not been reviewed by a clinician. A real brand would load its own
              reviewed content into the same list.
            </p>
            <p>
              When no model key is set, a stand-in writer fills the same structure from the list with fixed
              sentence patterns, and the guide says so at the bottom. The numbers on the{" "}
              <Link href="/proof">test page</Link> only ever come from a run with the model.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
