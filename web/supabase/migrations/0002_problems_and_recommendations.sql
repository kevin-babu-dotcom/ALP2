-- Problem dataset (seeded from the LeetCode CSV — see scripts/seed-problems.ts)
-- and per-user "seen" tracking for the recommendation system.

create table problems (
  id integer primary key,
  title text not null,
  description text not null,
  difficulty text not null,           -- 'Easy' | 'Medium' | 'Hard'
  topics text[] not null,             -- related_topics split by comma, as LeetCode labels them (e.g. "Hash Table")
  url text not null,
  acceptance_rate float,
  asked_by_faang boolean default false,
  companies text[]
);

-- No RLS — problems are public/read-only. The seed script writes via the
-- service-role key; the app reads via the normal per-request client (fine,
-- since there's no RLS to bypass).

create table seen_problems (
  user_id uuid references auth.users(id),
  problem_id integer references problems(id),
  seen_at timestamptz default now(),
  primary key (user_id, problem_id)
);

alter table seen_problems enable row level security;

create policy "Users see own seen problems"
  on seen_problems for select using (auth.uid() = user_id);
create policy "Users insert own seen problems"
  on seen_problems for insert with check (auth.uid() = user_id);

create index idx_problems_difficulty on problems(difficulty);
create index idx_problems_topics on problems using gin(topics);
create index idx_seen_problems_user on seen_problems(user_id);
