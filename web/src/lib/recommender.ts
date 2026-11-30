import { buildSkillProfile } from "@/lib/core/aggregation";
import { loadAllEvaluations } from "@/lib/storage/supabase-storage";
import {
  findAnyProblem,
  findAnyUnseenProblem,
  findCandidateProblems,
  getSeenProblemIds,
  type Problem,
} from "@/lib/storage/problems-storage";

export type { Problem };

// ---------------------------------------------------------------------------
// Topic vocabulary bridging.
//
// Our internal taxonomy (src/lib/core/schemas/taxonomy.ts) is kebab-case
// (e.g. "hash-table", "two-pointers") and AI-assigned per submission. The CSV
// dataset's `related_topics` column uses LeetCode's own labels verbatim
// (e.g. "Hash Table", "Two Pointers") — different casing/spacing, and a
// handful of genuinely different words (plurals, abbreviations). To find
// problems for a student's weakest internal topic, we need to translate that
// topic into the label `problems.topics` actually contains.
//
// A generic "kebab-case -> Title Case" transform round-trips ~35 of the 42
// distinct labels in this dataset correctly on its own; the rest are
// irregular and listed explicitly below. Verified against the full CSV
// dataset (see conversation) — every internal topic that has ANY counterpart
// in this dataset resolves to the exact label used there.
// ---------------------------------------------------------------------------

const CSV_TOPIC_LABEL_OVERRIDES: Record<string, string> = {
  arrays: "Array",
  strings: "String",
  sorting: "Sort",
  deque: "Dequeue",
  randomized: "Random",
  "divide-and-conquer": "Divide and Conquer",
  "depth-first-search": "Depth-first Search",
  "breadth-first-search": "Breadth-first Search",
};

/** Internal kebab-case topic -> the label used in `problems.topics`, if any. */
export function internalTopicToCsvLabel(topic: string): string {
  if (CSV_TOPIC_LABEL_OVERRIDES[topic]) return CSV_TOPIC_LABEL_OVERRIDES[topic];
  return topic
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Per spec: mastery < 0.4 -> Easy, 0.4-0.7 -> Medium, > 0.7 -> Hard. */
export function targetDifficultyForMastery(mastery: number): "Easy" | "Medium" | "Hard" {
  if (mastery < 0.4) return "Easy";
  if (mastery <= 0.7) return "Medium";
  return "Hard";
}

const FRESH_ACCOUNT_TOPICS = ["Array", "Hash Table"];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Recommends the next problem for a student to solve, server-side only.
 *
 * - No evaluations yet: a random Easy problem tagged Array or Hash Table
 *   (the most common entry-point topics).
 * - Otherwise: targets their weakest attempted topic (lowest
 *   `raw_mastery_score` — the undiluted per-topic mastery in [0,1], not the
 *   evidence-discounted `score` used for display) that has any counterpart
 *   in the `problems` table, at the difficulty matching that mastery level.
 *   If that topic has no unseen problems at the target difficulty, tries
 *   progressively less-weak topics, then falls back to the fresh-account
 *   default, then to any unseen problem, then (only if the student has
 *   somehow seen every row) any problem at all — recommendProblem always
 *   returns something rather than throwing.
 */
export async function recommendProblem(userId: string): Promise<Problem> {
  const evaluations = await loadAllEvaluations(userId);
  const seenIds = await getSeenProblemIds(userId);

  if (evaluations.length === 0) {
    return recommendFreshAccountProblem(seenIds);
  }

  const profile = buildSkillProfile(evaluations);
  const weakestFirst = [...profile.topics].sort(
    (a, b) => a.raw_mastery_score - b.raw_mastery_score
  );

  for (const topicProfile of weakestFirst) {
    const label = internalTopicToCsvLabel(topicProfile.topic);
    const difficulty = targetDifficultyForMastery(topicProfile.raw_mastery_score);

    const candidates = await findCandidateProblems({
      topics: [label],
      difficulty,
      excludeIds: seenIds,
    });
    if (candidates.length > 0) return pickRandom(candidates);
  }

  // No attempted topic had an available unseen problem — fall back to the
  // fresh-account default, then to anything unseen, then to anything at all.
  return recommendFreshAccountProblem(seenIds);
}

async function recommendFreshAccountProblem(seenIds: Set<number>): Promise<Problem> {
  const candidates = await findCandidateProblems({
    topics: FRESH_ACCOUNT_TOPICS,
    difficulty: "Easy",
    excludeIds: seenIds,
  });
  if (candidates.length > 0) return pickRandom(candidates);

  const anyUnseen = await findAnyUnseenProblem(seenIds);
  if (anyUnseen.length > 0) return pickRandom(anyUnseen);

  // The student has seen every problem in the dataset. Recommend something
  // rather than crash the dashboard.
  const anyProblem = await findAnyProblem();
  if (anyProblem.length > 0) return pickRandom(anyProblem);

  throw new Error("No problems available — has the `problems` table been seeded?");
}
