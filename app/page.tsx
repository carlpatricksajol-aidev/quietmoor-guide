import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  Brain,
  CalendarClock,
  Check,
  Coffee,
  Laptop,
  Moon,
  Smartphone,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import { FloatField } from "@/components/FloatField";
import { ProductArt } from "@/components/ProductArt";
import { QuizCta } from "@/components/QuizCta";
import { RangeCarousel } from "@/components/RangeCarousel";
import { ResultsCarousel } from "@/components/ResultsCarousel";
import { BRAND } from "@/lib/brand";
import { CUT, PHOTO } from "@/lib/photos";
import {
  checkoutHref,
  firstBoxPrice,
  firstBoxSaving,
  firstBoxSeparately,
  monthlySaving,
  perNight,
  planContents,
  PLAN_TERMS,
  PLANS,
} from "@/lib/plans";
import { perMonth, PRODUCTS, usd } from "@/lib/products";
import { readProof } from "@/lib/proof";
import { OBSTACLE_LABEL } from "@/lib/quiz/questions";
import { planCount, problems, rangeSlides, showcaseSlides } from "@/lib/showcase";
import type { Obstacle } from "@/lib/types";

// The landing page has one job: get a visitor into the quiz and show what comes out of it.
// Order: the question, how it works, what you get, a step for each problem, the range,
// the plans, the measured numbers, questions, one last way in.

// The measured numbers, read from the file the 20-customer test writes. With no file (or a
// run that was not written by the model) the section is left out.
async function measured() {
  "use cache";
  return readProof();
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const OBSTACLE_ICON: Record<Obstacle, LucideIcon> = {
  racing_thoughts: Brain,
  phone: Smartphone,
  late_caffeine: Coffee,
  noise_light: VolumeX,
  late_meals: Coffee,
  work_stress: Laptop,
  family: Moon,
  irregular_hours: CalendarClock,
};

// One floating piece. Three nested boxes so three movements never fight over one transform:
// the outer one is placed and shifts against the pointer, the middle one arrives on load,
// the inner one floats.
function Orb({ className, style, children }: { className: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <span className={`orb ${className}`} style={style}>
      <span className="orb__in">
        <span className="float">{children}</span>
      </span>
    </span>
  );
}

function AnswerChip({ obstacle }: { obstacle: Obstacle }) {
  const Icon = OBSTACLE_ICON[obstacle];
  return (
    <span className="chiplet chiplet--answer">
      <Icon size={22} strokeWidth={1.5} />
      {cap(OBSTACLE_LABEL[obstacle])}
    </span>
  );
}

function NightRing({ night }: { night: number }) {
  return (
    <span className="chiplet chiplet--night mono">
      Night {night} of 7
      <svg viewBox="0 0 36 36" width="30" height="30">
        <circle className="ring__track" cx="18" cy="18" r="14" />
        <circle className="ring__on" cx="18" cy="18" r="14" pathLength="7" strokeDasharray={`${night} 7`} />
      </svg>
    </span>
  );
}

const HOW: { title: string; text: string; art: ReactNode }[] = [
  {
    title: "Answer ten questions",
    text: "About two minutes. Your day, your evenings, what keeps you up.",
    art: (
      <svg viewBox="0 0 220 150" aria-hidden="true">
        <rect className="art-sheet" x="26" y="14" width="168" height="122" rx="10" />
        <path className="art-fill" d="M26 24a10 10 0 0 1 10-10h148a10 10 0 0 1 10 10v8H26z" />
        <circle className="art-line" cx="54" cy="58" r="8" />
        <circle className="art-fill" cx="54" cy="88" r="9" />
        <path className="art-tick" d="m49.5 88 3.2 3.2 6-6.6" />
        <circle className="art-line" cx="54" cy="118" r="8" />
        <path className="art-line" d="M76 58h92M76 88h92M76 118h92" />
      </svg>
    ),
  },
  {
    title: "Get your seven nights",
    text: "Every step has a time from your own clock and the reason it is there.",
    art: (
      <svg viewBox="0 0 220 150" aria-hidden="true">
        <path className="art-sheet" d="M36 14h148a10 10 0 0 1 10 10v84l-28 28H36a10 10 0 0 1-10-10V24a10 10 0 0 1 10-10z" />
        <path className="art-fill" d="M194 108v10a18 18 0 0 1-18 18h-10z" />
        <path className="art-line" d="M44 44h132" />
        <text className="art-time" x="44" y="72">5:20 pm</text>
        <text className="art-time" x="44" y="98">8:30 pm</text>
        <text className="art-time" x="44" y="124">9:45 pm</text>
        <path className="art-line" d="M112 67h60M112 93h60M112 119h44" />
      </svg>
    ),
  },
  {
    title: "Follow it, one evening at a time",
    text: "Tick each step. Tomorrow's tip is ready when you are.",
    art: (
      <svg viewBox="0 0 220 150" aria-hidden="true">
        <rect className="art-sheet" x="26" y="14" width="124" height="122" rx="10" />
        <rect className="art-fill" x="42" y="38" width="18" height="18" rx="4" />
        <path className="art-tick" d="m46.5 47 3.4 3.4 6.4-7" />
        <rect className="art-line" x="42" y="68" width="18" height="18" rx="4" />
        <rect className="art-line" x="42" y="98" width="18" height="18" rx="4" />
        <path className="art-line" d="M74 47h60M74 77h60M74 107h60" />
        <circle className="art-track" cx="172" cy="102" r="26" />
        <path className="art-ring" d="M172 76a26 26 0 0 1 26 26" />
      </svg>
    ),
  },
];

const FAQ: { q: string; a: ReactNode }[] = [
  { q: "Is the plan free?", a: "Yes. The quiz and the plan cost nothing here." },
  {
    q: "What does the quiz ask?",
    a: "Ten questions: your name, what you want from your evenings, a bad night in your own words, the times of your day and your work, what keeps you up, what you have tried, caffeine, diet limits, why you bought Evening Blend, and three safety questions. The two you answer in your own words are what make the plan sound like you.",
  },
  {
    q: "How long does it take?",
    a: "About two minutes to answer. Your plan is then written and checked in about 30 to 45 seconds.",
  },
  {
    q: "Is this medical advice?",
    a: "No. If you are pregnant or nursing, take prescription medicine or have a health condition, talk to your doctor first. Your plan leaves the drink mixes out until you have.",
  },
  {
    q: "Where do the steps come from?",
    a: "From an approved list. The writer may rephrase a step so it fits you, but it cannot add advice, and every line is checked before you see it.",
  },
  {
    q: "How are products recommended?",
    a: "By rules in code, not by a model. Each product goes with certain steps and certain answers. One is recommended only when a step of it is in your plan or one of your answers points to it, and your result shows that answer as the reason. After a safety yes, nothing you eat or drink is recommended.",
  },
  {
    q: "How much does it cost?",
    a: `The quiz and your seven-night plan are free. Products can be bought once or on a delivery plan: ${PLANS.map((plan) =>
      plan.firstBoxPrice !== undefined
        ? `${plan.name} is ${usd(plan.firstBoxPrice)} for the first box, then ${perMonth(plan.monthlyPrice)}`
        : `${plan.name} is ${perMonth(plan.monthlyPrice)}`,
    ).join(", ")}. Plans can be skipped, paused or cancelled at any time.`,
  },
  {
    q: "Is Quietmoor a real brand?",
    a: (
      <>
        No. {BRAND.name} and its products are made up, and the prices are made up too. Nothing is sold here.
        This site is a work sample by Carl Sajol that shows a
        quiz turning into a personal guide, and the photographs were made with an image model. See{" "}
        <Link href="/how">how it is built</Link> and <Link href="/proof">the 20-customer test</Link>.
      </>
    ),
  },
];

export default async function Home() {
  const proof = await measured();
  const slides = showcaseSlides();
  const cards = problems();
  const range = rangeSlides();
  const picked = planCount();

  // Two real lines for the floating plan cards: the product step of the first example, and
  // the phone step of the second.
  const blendStep = slides[0].rows.find((r) => r.kind === "product") ?? slides[0].rows[0];
  const phoneStep = slides[1].rows.find((r) => r.tipId === "screens-off") ?? slides[1].rows[0];

  return (
    <>
      {/* 1. The question, one product, one way in. The floating pieces tell the story:
             what keeps you up goes in, a plan with clock times comes out. */}
      <section className="hero on-blue">
        <div className="wrap hero__grid">
          <div className="hero__text">
            <p className="label">The 2-minute evening quiz</p>
            <h1 className="h-hero">What is keeping you up?</h1>
            <p className="hero__lede">
              Answer ten questions. Get a 7-night plan and the products that fit your evenings.
            </p>
            <QuizCta />
            <p className="hero__quiet">About 2 minutes. No account. Free.</p>
          </div>

          <FloatField className="orbit" parallax>
            <span className="orbit__ghost" aria-hidden="true">
              Evening
            </span>
            <i className="orbit__shadow" aria-hidden="true" />
            <Image
              className="orbit__tin"
              src={CUT.tin}
              alt={`A tin of ${BRAND.name} ${BRAND.product}`}
              priority
              sizes="(min-width: 960px) 30vw, 60vw"
            />
            <div className="orbit__pieces" aria-hidden="true">
              <Orb className="orb--a1">
                <AnswerChip obstacle="racing_thoughts" />
              </Orb>
              <Orb className="orb--a2">
                <AnswerChip obstacle="phone" />
              </Orb>
              <Orb className="orb--a3 orb--wide">
                <AnswerChip obstacle="late_caffeine" />
              </Orb>
              <Orb className="orb--a4 orb--wide">
                <AnswerChip obstacle="work_stress" />
              </Orb>
              <Orb className="orb--p1">
                <span className="chiplet chiplet--plan">
                  <span className="mono">{blendStep.time}</span>
                  {blendStep.what}
                  <i className="limetick">
                    <Check size={14} strokeWidth={2.2} />
                  </i>
                </span>
              </Orb>
              <Orb className="orb--p2 orb--wide">
                <NightRing night={1} />
              </Orb>
              <Orb className="orb--moon">
                <span className="moondot">
                  <Moon size={24} strokeWidth={1.5} />
                </span>
              </Orb>
            </div>
          </FloatField>
        </div>
      </section>

      {/* 2. How the quiz works. */}
      <section className="section section--how" id="how" aria-labelledby="how-title">
        <div className="wrap">
          <header className="section__head section__head--center">
            <p className="label">How the quiz works</p>
            <h2 id="how-title" className="h-section">
              Three steps to your seven nights
            </h2>
          </header>
          <ol className="steps">
            {HOW.map((s, i) => (
              <li key={s.title} className="stepcard">
                <span className="stepcard__n" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="h-card">{s.title}</h3>
                <p>{s.text}</p>
                <div className="stepcard__art">{s.art}</div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. What you get: pick a problem, see the plan it leads to. Four made-up customers,
             each with their own sentence, their plan on a phone and their match. */}
      <section className="section seescreen on-tint" id="get" aria-labelledby="get-title">
        <div className="wrap">
          <div className="seepanel">
            <header className="section__head section__head--center">
              <h2 id="get-title" className="h-section">
                See what you get
              </h2>
              <p className="section__lede">Pick a problem. See the plan it leads to.</p>
            </header>
            <ResultsCarousel slides={slides} />
          </div>
        </div>
      </section>

      {/* 4. A step for each thing that keeps people up. The cards name the problem and the
             step; they promise no result. */}
      <section className="section" id="for-you" aria-labelledby="foryou-title">
        <div className="wrap">
          <h2 id="foryou-title" className="h-section foryou__title">
            Whatever keeps you up, there is a step for it
          </h2>
          <div className="foryou">
            <FloatField className="collage">
              <Image
                className="collage__a"
                src={PHOTO.woman}
                alt="A woman in white pyjamas sits on a bed holding a mug"
                sizes="(min-width: 960px) 20vw, 44vw"
              />
              <Image
                className="collage__b"
                src={PHOTO.man}
                alt="A man in a mustard sweatshirt reads a paper book in bed"
                sizes="(min-width: 960px) 18vw, 40vw"
              />
              <Image
                className="collage__c"
                src={PHOTO.morningUp}
                alt="Morning in a bright bedroom: a woman laughs as she pulls the curtain back, a mug in her hand"
                sizes="(min-width: 960px) 26vw, 58vw"
              />
              <span className="collage__chips" aria-hidden="true">
                <Orb className="orb--c1">
                  <span className="chiplet chiplet--plan">
                    <span className="mono">{phoneStep.time}</span>
                    {phoneStep.what}
                    <i className="limetick">
                      <Check size={14} strokeWidth={2.2} />
                    </i>
                  </span>
                </Orb>
                <Orb className="orb--c2">
                  <NightRing night={3} />
                </Orb>
              </span>
            </FloatField>

            <div className="foryou__side">
              <ul className="problems">
                {cards.map((c) => {
                  const Icon = OBSTACLE_ICON[c.obstacle];
                  return (
                    <li key={c.obstacle} className="problem">
                      <span className="problem__icon" aria-hidden="true">
                        <Icon size={22} strokeWidth={1.5} />
                      </span>
                      <span className="problem__text">
                        <b>{c.title}</b>
                        {c.step}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <QuizCta />
            </div>
          </div>
        </div>
      </section>

      {/* 5. The range, one product per slide. */}
      <section className="section section--range" id="range" aria-labelledby="range-title">
        <div className="wrap">
          <header className="section__head section__head--center">
            <h2 id="range-title" className="h-section">
              The range your plan can draw on
            </h2>
          </header>
        </div>
        <RangeCarousel slides={range} />
        <div className="wrap">
          <p className="range__safety">
            If a safety answer says to ask your doctor first, your plan leaves the drink mixes out.
          </p>
        </div>
      </section>

      {/* 6. The plans. The quiz names the one that fits; nothing here is sold. */}
      <section className="section section--flush" id="plans" aria-labelledby="plans-title">
        <div className="wrap">
          <header className="section__head section__head--center">
            <h2 id="plans-title" className="h-section">
              Pick a plan, or let the quiz pick
            </h2>
          </header>
          <ul className="plans">
            {PLANS.map((plan) => {
              const top = picked.top === plan.id;
              const all = [...plan.monthly, ...plan.firstBox];
              const save =
                firstBoxSaving(plan) > 0
                  ? `First box ${usd(firstBoxPrice(plan))} instead of ${usd(firstBoxSeparately(plan))}`
                  : monthlySaving(plan) > 0
                    ? `Save ${usd(monthlySaving(plan))} a month`
                    : "";
              return (
                <li key={plan.id} className={top ? "plan on-ink" : "plan"} data-top={top || undefined}>
                  <div className="plan__art" data-count={all.length} aria-hidden="true">
                    {top ? <span className="plan__tag">The quiz picks this most</span> : null}
                    <span className="plan__shelf">
                      {all.map((id) => (
                        <ProductArt key={id} id={id} decorative sizes="140px" />
                      ))}
                    </span>
                  </div>
                  <h3 className="plan__name">{plan.name}</h3>
                  <p className="plan__best">{plan.bestIf}</p>
                  <p className="plan__price">
                    <b className="mono">{usd(firstBoxPrice(plan))}</b>
                    <span className="mono">{plan.firstBoxPrice !== undefined ? "first box" : "/ month"}</span>
                  </p>
                  <p className="plan__night mono">
                    {plan.firstBoxPrice !== undefined ? `then ${perMonth(plan.monthlyPrice)}, ` : ""}
                    about {usd(perNight(plan))} a night
                  </p>
                  <div className="plan__get">
                    <p className="plan__gethead">What you get</p>
                    <ul className="checks checks--small">
                      {planContents(plan).map((line) => (
                        <li key={line}>
                          <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="plan__save">{save}</p>
                  <Link href={checkoutHref(plan.id)} className={top ? "btn btn--lime" : "btn btn--white"}>
                    Choose {plan.name}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="plans__terms">{PLAN_TERMS.join(". ")}.</p>
          <div className="plans__foot">
            <p>Not sure? Take the quiz and your result names the plan that fits.</p>
            <QuizCta />
          </div>
        </div>
      </section>

      {/* 7. Measured, not claimed. */}
      {proof ? (
        <section className="section section--flush" aria-labelledby="alike-title">
          <div className="wrap alike">
            <header className="section__head">
              <h2 id="alike-title" className="h-section">
                No two plans alike
              </h2>
              <p className="section__lede">Measured on {proof.customers} made-up test customers.</p>
              <Link href="/proof" className="textlink">
                See the full test
              </Link>
            </header>
            <dl className="alike__figures">
              <div>
                <dt>pairs of plans came out the same</dt>
                <dd>
                  {proof.identicalPairs} of {proof.pairs}
                </dd>
              </div>
              <div>
                <dt>of their sentences are shared by two plans, on average</dt>
                <dd>{pct(proof.overlap.mean)}</dd>
              </div>
              <div>
                <dt>to write and check one plan, on average</dt>
                <dd>{proof.seconds.mean.toFixed(0)} s</dd>
              </div>
            </dl>
          </div>
        </section>
      ) : null}

      {/* 8. Questions. */}
      <section className="section on-tint" id="faq" aria-labelledby="faq-title">
        <div className="wrap faq">
          <h2 id="faq-title" className="h-section">
            Questions
          </h2>
          <div className="faq__list">
            {FAQ.map((f) => (
              <details key={f.q} className="faq__item">
                <summary>
                  {f.q}
                  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                    <path d="M4 10h12M10 4v12" />
                  </svg>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 9. One last way in, with the whole range drifting around it. */}
      <section className="closing on-blue" aria-labelledby="closing-title">
        <FloatField className="closing__stage">
          <div className="closing__floats" aria-hidden="true">
            {PRODUCTS.map((p) => (
              <span key={p.id} className={`drift drift--${p.id}`}>
                <span className="float">
                  <ProductArt id={p.id} decorative sizes="220px" />
                </span>
              </span>
            ))}
            <Orb className="orb--k1">
              <span className="chiplet mono">{blendStep.time}</span>
            </Orb>
            <Orb className="orb--k2">
              <span className="chiplet mono">Night 1 of 7</span>
            </Orb>
            <Orb className="orb--k3">
              <span className="moondot">
                <Moon size={24} strokeWidth={1.5} />
              </span>
            </Orb>
          </div>
          <div className="wrap closing__text">
            <h2 id="closing-title" className="h-hero">
              Your first night can be tonight
            </h2>
            <p className="closing__lede">Ten questions, then your seven nights.</p>
            <QuizCta />
            <div className="closing__row" aria-hidden="true">
              <ProductArt id="night-notes" decorative sizes="120px" />
              <ProductArt id="evening-blend" decorative sizes="120px" />
              <ProductArt id="phone-rest" decorative sizes="120px" />
            </div>
          </div>
        </FloatField>
      </section>
    </>
  );
}
