import Link from "next/link";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { BRAND } from "@/lib/brand";
import { TIPS } from "@/lib/library/tips";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-write";
import { parseTime, sinceWake, to12 } from "@/lib/time";

// The sheet in the hero is real output: the first test customer run through steps 2 to 5
// with the stand-in writer. Nothing on it is typed by hand.
function exampleNight() {
  const profile = buildProfile(TEST_CUSTOMERS[0]);
  const candidates = selectCandidates(profile, safetyGate(profile, TIPS).allowed);
  const draft = standInDraft(profile, candidates);
  const lines = [...draft.days[0].items].sort(
    (a, b) =>
      sinceWake(parseTime(a.when) ?? 0, profile.wake) - sinceWake(parseTime(b.when) ?? 0, profile.wake),
  );
  return { profile, title: draft.title, lines };
}

export default function Home() {
  const { profile, title, lines } = exampleNight();
  return (
    <>
      <section className="hero">
        <div className="wrap hero__grid">
          <div className="hero__text">
            <h1>A 7-night plan written from your answers</h1>
            <p className="lede">
              Ten short questions about your nights. Your plan uses your own clock times and your own
              words, and every step tells you which answer it came from.
            </p>
            <div className="actions">
              <Link href="/quiz" className="btn">
                Take the quiz
              </Link>
              <Link href="/how" className="btn btn--quiet">
                See how it is built
              </Link>
            </div>
            <p className="note">About two minutes. No account, no email.</p>
          </div>

          <div className="hero__night">
            <article className="sheet" aria-label="Example plan">
              <p className="sheet__brand">{BRAND.name}</p>
              <h2 className="sheet__title">{title}</h2>
              <p className="sheet__meta">
                Up {to12(profile.wake)} · Lights out {to12(profile.bed)}
              </p>
              <p className="sheet__day">Night 1</p>
              <ol className="rail rail--compact">
                {lines.map((l) => (
                  <li key={l.tipId} className="rail__row">
                    <span className="rail__time">{to12(parseTime(l.when) ?? 0)}</span>
                    <div className="rail__body">
                      <p className="rail__what">{l.what}</p>
                      <p className="rail__why">{l.because}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </article>
            <p className="hero__caption">
              Example from the test set: {profile.firstName}, who gets up at {to12(profile.wake)}
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap split">
          <h2>What makes it yours</h2>
          <dl className="facts">
            <div>
              <dt>Your clock</dt>
              <dd>
                Every step has a time worked out from when you get up, finish work and go to bed. A
                night-shift plan runs from the afternoon to the next morning.
              </dd>
            </div>
            <div>
              <dt>Your words</dt>
              <dd>
                The plan quotes how you described a bad night, and each step names the answer it came
                from.
              </dd>
            </div>
            <div>
              <dt>Checked before you see it</dt>
              <dd>
                Steps come from an approved list. A line that could be handed to another customer
                unchanged is rewritten, or replaced by the approved wording. Three safety questions can take steps out, and no
                writer can put them back.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section section--band">
        <div className="wrap split">
          <h2>This is a work sample</h2>
          <div className="prose">
            <p>
              {BRAND.name} and {BRAND.product} do not exist. Carl Sajol built this to show how a quiz
              can become a personal guide that does not read like a template: the quiz, the eight
              steps behind it, the checks, and a test on 20 made-up customers.
            </p>
            <p className="links">
              <Link href="/how">How it is built</Link>
              <Link href="/proof">The 20-customer test</Link>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
