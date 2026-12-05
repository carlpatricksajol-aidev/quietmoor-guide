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

`run.ts` runs them in order. The approved list is `lib/library/tips.ts` (demo content, not
reviewed by a clinician). The model client is `lib/model/openrouter.ts`. Storage is
`lib/store/` (Supabase, or a local file). Pages are in `app/`, tests in `tests/`.

## The brand and the screens

Quietmoor and Evening Blend are made up. The four photographs in `public/brand/` were made
with an image model: one packshot first, then three scenes that use it as the reference, so
the tin is the same in every picture. Icons are lucide (`lucide-react`, pinned).

- `/` the landing page: the photograph, a real example night, the product, the work-sample note.
- `/quiz` one question per screen, with Back, Enter to continue and a progress row.
- `/guide/[id]` the customer's page: tonight's steps to tick, one night at a time
  (`components/GuideNights.tsx`). Printing shows all seven nights.
- `/how` the eight steps; `/proof` the measured numbers from `proof/results.json`.
