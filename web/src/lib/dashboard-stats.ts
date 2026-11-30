import type { EvaluationRecord } from "@/lib/core/schemas/evaluation";
import type { SkillProfile } from "@/lib/core/aggregation";
import { TOPICS, topicDisplayName } from "@/lib/core/schemas/taxonomy";
import { internalTopicToCsvLabel } from "@/lib/recommender";
import { topicHasAnyProblem } from "@/lib/storage/problems-storage";

export interface TopicHighlight {
  name: string;
  masteryPct: number;
}

export interface DashboardStats {
  problemsSolved: number;
  conceptsCovered: number;
  totalTopics: number;
  strongestTopic: TopicHighlight | null;
  needsWorkTopic: TopicHighlight | null;
  byDifficulty: { easy: number; medium: number; hard: number };
}

/**
 * Derives dashboard stat-bar values from evaluations already loaded for
 * buildSkillProfile() — no extra evaluation fetch. The only additional I/O is
 * a per-candidate-topic existence check against `problems`, needed because
 * "Needs Work" must point at a topic that's actually recommendable.
 */
export async function computeDashboardStats(
  evaluations: EvaluationRecord[],
  skillProfile: SkillProfile
): Promise<DashboardStats> {
  const coveredTopics = new Set<string>();
  const byDifficulty = { easy: 0, medium: 0, hard: 0 };

  for (const ev of evaluations) {
    for (const t of ev.topics) {
      if (t.mastery_score > 0) coveredTopics.add(t.topic);
    }
    const diff = ev.problem.difficulty.toLowerCase();
    if (diff === "easy" || diff === "medium" || diff === "hard") {
      byDifficulty[diff] += 1;
    }
  }

  const strongCandidate = [...skillProfile.topics]
    .filter((t) => t.questions_attempted >= 2)
    .sort((a, b) => b.raw_mastery_score - a.raw_mastery_score)[0];

  const strongestTopic: TopicHighlight | null = strongCandidate
    ? {
        name: topicDisplayName(strongCandidate.topic),
        masteryPct: Math.round(strongCandidate.raw_mastery_score * 100),
      }
    : null;

  const weakCandidates = [...skillProfile.topics]
    .filter((t) => t.questions_attempted >= 1)
    .sort((a, b) => a.raw_mastery_score - b.raw_mastery_score);

  let needsWorkTopic: TopicHighlight | null = null;
  for (const candidate of weakCandidates) {
    const csvLabel = internalTopicToCsvLabel(candidate.topic);
    if (await topicHasAnyProblem(csvLabel)) {
      needsWorkTopic = {
        name: topicDisplayName(candidate.topic),
        masteryPct: Math.round(candidate.raw_mastery_score * 100),
      };
      break;
    }
  }

  return {
    problemsSolved: evaluations.length,
    conceptsCovered: coveredTopics.size,
    totalTopics: TOPICS.length,
    strongestTopic,
    needsWorkTopic,
    byDifficulty,
  };
}
