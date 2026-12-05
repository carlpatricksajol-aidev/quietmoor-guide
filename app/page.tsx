import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, CupSoda, MoonStar, Quote, ShieldCheck, Thermometer } from "lucide-react";
import { TEST_CUSTOMERS } from "@/data/test-customers";
import { BRAND } from "@/lib/brand";
import { TIPS } from "@/lib/library/tips";
import { buildProfile } from "@/lib/pipeline/2-profile";
import { safetyGate } from "@/lib/pipeline/3-safety";
import { selectCandidates } from "@/lib/pipeline/4-select";
import { standInDraft } from "@/lib/pipeline/5-write";
import { STEPS } from "@/lib/quiz/questions";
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
  const product = candidates.find((c) => c.tip.product);
  return { profile, title: draft.title, lines, productLine: lines.find((l) => l.tipId === product?.tip.id) };
}

const icon = { size: 18, strokeWidth: 1.5, "aria-hidden": true } as const;

export default function Home() {
  const { profile, title, lines, productLine } = exampleNight();
  return (
    <>
      <section className="hero hero--scene">
        <Image
          className="hero__img"
          src="/brand/hero.webp"
          alt={`A tin of ${BRAND.name} ${BRAND.product} beside a stoneware cup and a brass spoon on a stone counter, lit by one lamp`}
          width={2400}
          height={1357}
          sizes="100vw"
          priority
        />
        <div className="wrap hero__inner">
          <div className="hero__text enter">
            <h1>A 7-night plan written from your answers</h1>
            <p className="lede">
              {STEPS.length} short questions about your nights. Your plan uses your own clock times and
              your own words, and every step tells you which answer it came from.
            </p>
            <div className="actions">
              <Link href="/quiz" className="btn btn--paper">
                Take the quiz
                <ArrowRight {...icon} />
              </Link>
              <Link href="/how" className="btn btn--ghost">
                See how it is built
              </Link>
            </div>
            <p className="note">About two minutes. No account, no email.</p>
          </div>

          <div className="hero__sheet enter enter--late">
            <article className="sheet" aria-label="Example plan">
              <p className="sheet__brand">
                <span className="lampdot" aria-hidden="true" />
                {BRAND.name}
              </p>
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

      <section className="section section--first">
        <div className="wrap split">
          <h2>What makes it yours</h2>
          <dl className="facts">
            <div>
              <dt>
                <Clock {...icon} />
                Your clock
              </dt>
              <dd>
                Every step has a time worked out from when you get up, finish work and go to bed. A
                night-shift plan runs from the afternoon to the next morning.
              </dd>
            </div>
            <div>
              <dt>
                <Quote {...icon} />
                Your words
              </dt>
              <dd>
                The plan quotes how you described a bad night, and each step names the answer it came
                from.
              </dd>
            </div>
            <div>
              <dt>
                <ShieldCheck {...icon} />
                Checked before you see it
              </dt>
              <dd>
                Steps come from an approved list. A line that could be handed to another customer
                unchanged is rewritten, or replaced by the approved wording. Three safety questions
                can take steps out, and no writer can put them back.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section product">
        <div className="wrap product__grid">
          <figure className="product__tin">
            <Image
              src="/brand/tin.webp"
              alt={`A matte charcoal tin with a cream paper label that reads ${BRAND.name}, ${BRAND.product}, caffeine-free evening drink mix`}
              width={1200}
              height={1500}
              sizes="(min-width: 960px) 420px, 80vw"
            />
          </figure>
          <div className="product__text">
            <p className="eyebrow">{BRAND.name}</p>
            <h2>{BRAND.product}</h2>
            <p className="lede">
              {BRAND.productLine.charAt(0).toUpperCase() + BRAND.productLine.slice(1)}. It is one step
              in each night of your plan, at a time set from your own lights out.
            </p>
            <ul className="product__facts">
              <li>
                <MoonStar {...icon} />
                Caffeine-free
              </li>
              <li>
                <CupSoda {...icon} />
                Mix one serving as the label says
              </li>
              <li>
                <Thermometer {...icon} />
                Drink it warm, at the same time each evening
              </li>
              <li>
                <ShieldCheck {...icon} />
                Left out of your plan if a safety answer says to ask your doctor first
              </li>
            </ul>
            <Image
              className="product__scoop"
              src="/brand/scoop.webp"
              alt="The open tin filled with a pale powder, a brass measuring spoon in front of it"
              width={1200}
              height={1200}
              sizes="(min-width: 960px) 360px, 80vw"
            />
          </div>
        </div>
      </section>

      <section className="words">
        <div className="wrap words__grid">
          <Image
            className="words__img"
            src="/brand/ritual.webp"
            alt="Two hands in a knit jumper holding a warm stoneware cup, the tin and a lamp on the bedside table behind"
            width={1200}
            height={1500}
            sizes="(min-width: 960px) 460px, 100vw"
          />
          <div className="words__text">
            <h2>The plan gives your own words back</h2>
            <blockquote>{profile.whyBought}</blockquote>
            <p className="words__who">
              {profile.firstName}, a made-up test customer, answering &ldquo;Why did you buy {BRAND.product}&rdquo;
              {productLine
                ? `. The plan uses that sentence as the reason for the ${to12(parseTime(productLine.when) ?? 0)} step`
                : ""}
            </p>
          </div>
        </div>
      </section>

      <section className="section section--band">
        <div className="wrap split">
          <h2>This is a work sample</h2>
          <div className="prose">
            <p>
              {BRAND.name} and {BRAND.product} do not exist, and the photographs of the tin were made
              with an image model. Carl Sajol built this to show how a quiz can become a personal guide
              that does not read like a template: the quiz, the eight steps behind it, the checks, and a
              test on 20 made-up customers.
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
