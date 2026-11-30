# ALP2

A web app that evaluates a student's coding solution using an LLM call, saves the
result as an immutable evaluation record, and (eventually) aggregates all past
evaluations into a per-topic skill profile. It analyzes not just correctness but
which topics a problem tests, how hard those concepts are in context, and how well
a solution demonstrates mastery of them.

```text
Problem + Solution
        ↓
AI Evaluation (structured JSON)
        ↓
Immutable evaluation record (Supabase)
        ↓
Aggregation Engine (per-user skill profile — not wired into the UI yet)
```

This started as a single-user CLI (`leetcode-score`) and has been migrated into a
multi-student Next.js + Supabase web app. All scoring/aggregation logic lives in
`web/src/lib/core/` and is unchanged from the original CLI's implementation.

## Status: Phase 3

The Groq path (`AI_PROVIDER=groq`) now runs 3 smaller JSON-mode calls instead of
one big structured-output call — see `web/src/lib/core/ai/groq.ts`:

1. **Problem & Topics** — problem summary, topic list + weights, difficulty. Skipped
   entirely on a `problem_cache` hit (same problem, any student, ever) via
   `getCachedProblemData`/`saveProblemCache` in `web/src/lib/storage/supabase-storage.ts`
   (service-role client, no RLS on that table).
2. **Submission Scoring** — analysis, complexity, per-topic mastery for the topics Call 1 found.
3. **Behavior & Feedback** — behavioral metrics, score weights, errors, feedback.

Results are merged into the same `AiEvaluationOutput` shape the OpenAI path produces,
then handed to the unchanged `buildEvaluationRecord`. The OpenAI path itself is
untouched — still one call, still doesn't use the cache. No retry-with-repair
and no rate limiter yet (Phase 4).

## Project layout

```
web/
  src/app/            Next.js App Router pages (login, signup, dashboard, submit, evaluation/[id])
  src/lib/core/        Reused scoring/aggregation logic (ai, schemas, scoring, aggregation, utils)
  src/lib/supabase/    Supabase client utilities (browser, server, proxy/session refresh)
  src/lib/storage/      Supabase-backed storage adapter
  supabase/migrations/  SQL migrations
  tests/               Vitest suite for the core logic
```

## Setup

1. `cd web && npm install`
2. Create a Supabase project. In **Authentication → Providers → Email**, disable
   "Confirm email" for frictionless local testing (re-enable before real users).
3. Copy `web/.env.local.example` to `web/.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API)
   - `SUPABASE_SERVICE_ROLE_KEY` — used for `problem_cache` reads/writes (bypasses RLS)
   - `AI_PROVIDER` (`groq` or `openai`) and the matching `GROQ_API_KEY`/`OPENAI_API_KEY`
4. Apply `web/supabase/migrations/0001_init.sql` via the Supabase dashboard's SQL
   editor (or `supabase link` + `supabase db push` if you use the Supabase CLI).
5. `npm run dev` inside `web/`, then sign up, submit a solution, and check the
   dashboard.

## Scripts (run inside `web/`)

- `npm run dev` — start the dev server
- `npm run build` / `npm run start` — production build/serve
- `npm run test` — run the Vitest suite (core logic only, no live API calls)
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — ESLint
