create table evaluations (
  id uuid primary key,
  user_id uuid references auth.users(id) not null,
  created_at timestamptz not null default now(),
  problem_title text not null,
  problem_difficulty text not null,
  language text not null,
  overall_score float not null,
  problem_fingerprint text not null,
  topics text[] not null,
  record jsonb not null  -- the full EvaluationRecord
);

-- Row Level Security: users only see their own evaluations
alter table evaluations enable row level security;
create policy "Users see own evaluations"
  on evaluations for select using (auth.uid() = user_id);
create policy "Users insert own evaluations"
  on evaluations for insert with check (auth.uid() = user_id);

-- Indexes for profile aggregation queries
create index idx_evaluations_user on evaluations(user_id);
create index idx_evaluations_fingerprint on evaluations(problem_fingerprint);

-- Cache for problem-level metadata (shared across all users)
-- Stores Call 1 results so repeated submissions of the same problem skip that call.
-- Not read/written by any Phase 1 code path (Groq/problem cache is Phase 3);
-- created now so the schema is stable from the start.
create table problem_cache (
  fingerprint text primary key,
  created_at timestamptz not null default now(),
  problem_data jsonb not null  -- Call 1 output: problem, topics (partial), problem_characteristics, difficulty_dimensions, problem_difficulty_score
);

-- No RLS on problem_cache — it's shared, read by all, written by server only.
-- The server inserts via service role key, not the anon key.
