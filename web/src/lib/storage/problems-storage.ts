import type { PostgrestError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase errors are plain objects, not Error instances — wrap them so they
 * render usefully instead of as an opaque dump. Same pattern as
 * supabase-storage.ts.
 */
function wrap(context: string, error: PostgrestError): never {
  throw new Error(
    `${context}: ${error.message} (code ${error.code}${
      error.hint ? `, hint: ${error.hint}` : ""
    })`
  );
}

export interface Problem {
  id: number;
  title: string;
  description: string;
  difficulty: string; // 'Easy' | 'Medium' | 'Hard', as seeded from the CSV
  topics: string[]; // LeetCode's own topic labels (e.g. "Hash Table"), not our internal taxonomy
  url: string;
  acceptance_rate: number | null;
  asked_by_faang: boolean;
  companies: string[] | null;
}

/** A single problem by id, or null if it doesn't exist (no RLS on `problems`). */
export async function getProblemById(id: number): Promise<Problem | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("problems")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) wrap("Failed to load problem", error);
  return data;
}

/**
 * Candidate problems matching ANY of `topics` (LeetCode's own labels) at the
 * given difficulty, excluding `excludeIds`. Returns up to `limit` rows —
 * the caller picks randomly among them (Postgres `ORDER BY random()` isn't
 * expressible through supabase-js's query builder, and at this dataset's
 * size — a few hundred rows per difficulty at most — fetching a capped set
 * and picking client-side is simplest and plenty fast).
 */
export async function findCandidateProblems(params: {
  topics: string[];
  difficulty: string;
  excludeIds: Set<number>;
  limit?: number;
}): Promise<Problem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("problems")
    .select("*")
    .eq("difficulty", params.difficulty)
    .overlaps("topics", params.topics)
    .limit(params.limit ?? 50);

  if (params.excludeIds.size > 0) {
    query = query.not("id", "in", `(${[...params.excludeIds].join(",")})`);
  }

  const { data, error } = await query;
  if (error) wrap("Failed to query candidate problems", error);
  return data ?? [];
}

/** Whether any problem in the dataset carries this CSV topic label — used to filter which weak topics are actually recommendable. */
export async function topicHasAnyProblem(csvLabel: string): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("problems")
    .select("id")
    .overlaps("topics", [csvLabel])
    .limit(1);

  if (error) wrap("Failed to check topic availability", error);
  return (data ?? []).length > 0;
}

/** Any unseen problems at all, regardless of topic/difficulty — last-resort fallback. */
export async function findAnyUnseenProblem(
  excludeIds: Set<number>,
  limit = 50
): Promise<Problem[]> {
  const supabase = await createClient();

  let query = supabase.from("problems").select("*").limit(limit);
  if (excludeIds.size > 0) {
    query = query.not("id", "in", `(${[...excludeIds].join(",")})`);
  }

  const { data, error } = await query;
  if (error) wrap("Failed to query fallback problems", error);
  return data ?? [];
}

/** Any problems at all — absolute last resort, when a user has seen every row. */
export async function findAnyProblem(limit = 50): Promise<Problem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("problems").select("*").limit(limit);
  if (error) wrap("Failed to query problems", error);
  return data ?? [];
}

/** The set of problem ids this user has already been shown/submitted against. */
export async function getSeenProblemIds(userId: string): Promise<Set<number>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("seen_problems")
    .select("problem_id")
    .eq("user_id", userId);

  if (error) wrap("Failed to load seen problems", error);
  return new Set((data ?? []).map((row) => row.problem_id));
}

/** Marks a problem as seen by this user. Idempotent — re-submitting the same problem is fine. */
export async function markProblemSeen(userId: string, problemId: number): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("seen_problems")
    .upsert(
      { user_id: userId, problem_id: problemId },
      { onConflict: "user_id,problem_id", ignoreDuplicates: true }
    );

  if (error) wrap("Failed to mark problem as seen", error);
}
