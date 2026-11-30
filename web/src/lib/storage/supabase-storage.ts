import type { PostgrestError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import {
  EvaluationRecordSchema,
  type EvaluationRecord,
} from "@/lib/core/schemas/evaluation";
import {
  GroqCall1Schema,
  type GroqCall1Output,
} from "@/lib/core/schemas/groq-calls";

/**
 * Supabase errors are plain objects ({code, details, hint, message}), not
 * Error instances — thrown as-is they render as an opaque, useless dump in
 * Next's error overlay. Wrap them in a real Error with a readable message.
 */
function wrap(context: string, error: PostgrestError): never {
  throw new Error(
    `${context}: ${error.message} (code ${error.code}${
      error.hint ? `, hint: ${error.hint}` : ""
    })`
  );
}

export interface EvaluationListItem {
  id: string;
  problem_title: string;
  problem_difficulty: string;
  overall_score: number;
  created_at: string;
}

/** Insert a newly built evaluation record, owned by `userId`. */
export async function saveEvaluation(
  record: EvaluationRecord,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from("evaluations").insert({
    id: record.id,
    user_id: userId,
    created_at: record.created_at,
    problem_title: record.problem.title,
    problem_difficulty: record.problem.difficulty,
    language: record.submission.language,
    overall_score: record.overall.derived_solution_score ?? record.overall.solution_score,
    problem_fingerprint: record.duplicate_analysis.problem_fingerprint,
    topics: record.topics.map((t) => t.topic),
    record,
  });

  if (error) wrap("Failed to save evaluation", error);
}

/**
 * Full evaluation records for a user, newest first. Kept ready for a future
 * buildSkillProfile wiring — the dashboard list does NOT use this (it queries
 * the flat columns directly instead, see listEvaluations).
 */
export async function loadAllEvaluations(userId: string): Promise<EvaluationRecord[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("evaluations")
    .select("record")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) wrap("Failed to load evaluations", error);

  return (data ?? []).map((row) => EvaluationRecordSchema.parse(row.record));
}

/** Lightweight flat-column listing for the dashboard — no jsonb parse. */
export async function listEvaluations(userId: string): Promise<EvaluationListItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("evaluations")
    .select("id, problem_title, problem_difficulty, overall_score, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) wrap("Failed to list evaluations", error);

  return data ?? [];
}

/** A single evaluation, only if owned by `userId`; null otherwise (RLS also enforces this). */
export async function loadEvaluation(
  id: string,
  userId: string
): Promise<EvaluationRecord | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("evaluations")
    .select("record")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) wrap("Failed to load evaluation", error);
  if (!data) return null;

  return EvaluationRecordSchema.parse(data.record);
}

/**
 * Count of this user's prior submissions to the same problem. The old
 * fs-based version returned `{ count, ids }` for its own crash-recovery
 * path, which no longer exists — evaluator.ts only ever read `.count`, so
 * this simplifies to a plain number.
 */
export async function countPriorFingerprints(
  fingerprint: string,
  userId: string
): Promise<number> {
  const supabase = await createClient();

  const { count, error } = await supabase
    .from("evaluations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("problem_fingerprint", fingerprint);

  if (error) wrap("Failed to count prior fingerprints", error);
  return count ?? 0;
}

/**
 * Shared problem_cache table — Call 1's output is a property of the problem,
 * not the submission, so it's the same for every student solving it. No RLS
 * on this table; reads and writes both go through the service-role client.
 */
export async function getCachedProblemData(
  fingerprint: string
): Promise<GroqCall1Output | null> {
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from("problem_cache")
    .select("problem_data")
    .eq("fingerprint", fingerprint)
    .maybeSingle();

  if (error) wrap("Failed to read problem cache", error);
  if (!data) return null;

  const parsed = GroqCall1Schema.safeParse(data.problem_data);
  // A cached row that no longer matches the current shape (e.g. after a
  // prompt/schema change) is treated as a miss rather than a hard failure.
  return parsed.success ? parsed.data : null;
}

export async function saveProblemCache(
  fingerprint: string,
  data: GroqCall1Output
): Promise<void> {
  const supabase = createServiceClient();

  const { error } = await supabase
    .from("problem_cache")
    .upsert({ fingerprint, problem_data: data });

  if (error) wrap("Failed to save problem cache", error);
}
