# Quiz to personal guide (work sample)

A quiz that turns one customer's answers into a personal 7-night plan, for a made-up
wellness brand (Quietmoor, Evening Blend). Built by Carl Sajol. Not medical advice.

Stack: Next.js (App Router, TypeScript), Postgres on Supabase, Claude through OpenRouter.

## Run it

    npm install
    npm run dev          # http://localhost:3000
    npm test             # unit tests, no live service is called
    npm run build

With no keys the app still works: a stand-in writer fills the plan from the approved list,
the guide says "Sample writer (no model key set)", and guides are kept in `.data/store.json`.

Copy `.env.example` to `.env.local` to switch the real parts on:

- `OPENROUTER_API_KEY`: the model writes the plan and runs the swap test.
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (the project's secret key, `sb_secret_...`; the older service_role key also works): guides and events go to Postgres.
  Run `supabase/schema.sql` once in the project's SQL editor first.

`npm run proof` makes guides for the 20 test customers and writes `proof/results.json`
(overlap between guides, time and cost per guide). The `/proof` page shows that file and
nothing else; a run without a model key is written to a separate file the page ignores.

## The pipeline (lib/pipeline)

| Step | File | What it does |
| --- | --- | --- |
| 1 Quiz | `1-quiz.ts` | Accepts only well-formed answers |
| 2 Profile | `2-profile.ts` | One typed record; keeps the customer's own sentences |
| 3 Safety gate | `3-safety.ts` | Code, no model: removes unsafe steps, adds fixed doctor lines |
| 4 Select | `4-select.ts` | Picks from the approved list, sets each step's clock time |
| 5 Write | `5-write.ts` | Model writer (structured output) and the stand-in writer |
| 6 Check | `6-check.ts` | Code rules, then the swap test: rewrite once or drop |
| 7 Render | `7-render.ts` | The branded page; prints as a clean PDF |
| 8 Learn | `8-learn.ts` | Events, and the next tip from what is not done |
| 9 Recommend | `9-recommend.ts` | Code, no model: up to three products and one plan, each with the answer it came from; nothing you eat or drink after a safety yes |

`run.ts` runs steps 2 to 6; steps 7 to 9 run when the page is shown, from the stored guide.
The made-up range is `lib/products.ts` and the three plans, with every sum the pages show,
are `lib/plans.ts`. The approved list is `lib/library/tips.ts` (demo content, not
reviewed by a clinician). The model client is `lib/model/openrouter.ts`. Storage is
`lib/store/` (Supabase, or a local file). Pages are in `app/`, tests in `tests/`.

## The brand and the screens

Quietmoor, its five products, their prices and the three plans are made up. Nothing is sold. The pictures in `public/brand/` were made with an
image model: one packshot first, then every other picture with it as the reference, so the
tin is the same everywhere. The people in the photographs are not customers. `lib/photos.ts`
imports them, so the build knows their sizes and serves each at a content-hashed address:
`PHOTO` for the rectangular photographs, `CUT` for the product cut out on a transparent
ground (`public/brand/cut/`).

The look is set down in `design-brief.md`: a light, calm, customer-facing page (white and a
light blue-grey `#C7D1DD`, ink `#04214A`, Elite Blue `#0251B0` for the brand shape, and one
accent, Volt Lime `#D1FF42`, used only as a fill with ink on it), Outfit for headings, Hanken Grotesk for reading, IBM Plex Mono for clock times.
Styles are plain CSS, one file per page in `app/styles/`. There is no animation library:
the moves are CSS plus three small client components, and all of them are off with reduced
motion.

- `/` the landing page has one job, to get a visitor into the quiz. In order: a blue hero with
  the question, one product and one button, with the answers and plan lines floating round
  the tin; how the quiz works; "See what you get", four made-up customers shown on a phone;
  a step for each thing that keeps people up; the range, one product per slide; three plans;
  the measured numbers (read from `proof/results.json`); questions; a closing band.
  - `lib/showcase.ts` works out everything those sections show with the pipeline's own
    code (steps 2 to 5 with the stand-in writer, then step 9): each example's night 1, its
    product match and plan, the step named on each problem card, each range slide, and
    which plan the rules pick most over the 20 test customers. Nothing there is typed.
  - `components/ResultsCarousel.tsx` (a list of problems, a phone with that customer's
    plan, their match) and `components/RangeCarousel.tsx` show one at a time (tabs or
    arrows, keys, swipe) and move on by themselves while on screen, holding on hover or
    focus and resting after a manual move. `components/FloatField.tsx` pauses the floating
    pieces off screen and lets them shift a few pixels against a desktop pointer.
  - `lib/prefill.ts`: values can travel to the quiz in the address and become its starting
    answers.
- `/quiz` (`components/QuizForm.tsx`) one question a screen and nothing else on it: the
  question large at the left with its number behind it, the answers at the right, and one
  bar at the foot with Back, the progress and Continue. Enter moves on. On a phone the two
  stack. Then a blue waiting screen: the tin, and the real seconds counted behind it.
- `/guide/[id]` the customer's page (`components/Result.tsx`, laid out in
  `app/styles/result.css`): one scroll in three numbered parts. 01 the product that fits
  best, large, with its one reason and one button, then the other picks as large pictures;
  02 tonight's steps to tick, with seven night buttons; 03 the plan that fits, what is in
  the box and the total. A slim bar names the parts and follows the page. All of it is
  step 9 and step 7 laid out; after a safety yes it shows no drink mix and no drink plan.
  Printing shows all seven nights.
- `/checkout` an order summary for a plan and a plain notice that this is a demo. There is no
  form on it: no email, no address, no card.
- `/how` the nine steps; `/proof` the measured numbers from `proof/results.json`.

## The CEO dashboard (`/ceo`)

A second work sample on the same brand: the daily profit and loss and a CEO view. Six pages, each named by the question it answers.

| Page | Question | What is on it |
|---|---|---|
| Today | Did we make money yesterday? | What yesterday kept after ads, what changed against the 7-day average, the month against its target |
| Profit and loss | Where did every dollar go? | What each day or week kept (stacked bars, best and lowest marked), the average day of the week, the statement beside the period before, where each $100 went, and the days or weeks as a table |
| Growth | What does a new customer cost? | What a new customer cost each day or week (cheapest and costliest marked), cost by paid channel, sales per ad dollar, cost of a new customer against the first order, the channels and the days or weeks as tables |
| Subscribers | Are people staying? | Plans started and ended each day or week (best and lowest marked, a dot for what each added), which plan grew, active plans, why they cancel, how long each month's subscribers stay, the days or weeks as a table |
| Products | What sells, and what does it earn? | Sales, units and margin for each product |
| Quiz | Is the quiz turning visitors into customers? | The path from a visit to a plan, and live figures from this demo's database |

What is real and what is not:

- Quietmoor has no orders, so the store's sales, costs and subscribers are **sample numbers**, made day by day in `lib/ceo/sample.ts` from each day's date (the history never changes). Every page says so.
- The figures marked **Live** on the Quiz page are counted from this demo's own database (`lib/ceo/live.ts`): guides written, seconds and cost per guide, lines the checks stopped, steps ticked.
- Every sum is worked out in `lib/ceo/pnl.ts` from daily rows, and that file does not know the rows are a sample. In a real store the rows are filled from Shopify (orders, refunds), the subscription app (renewals, failed payments), the ad platforms (spend) and this app's own tables (the quiz).
- "What changed" is written by code, not a model: each measure is compared with its own 7-day average and the three furthest from it are written out.
- The charts are drawn by hand in `components/ceo/Charts.tsx`; there is no chart library.
