import type { Trend } from "../schemas/taxonomy.js";

export interface TopicObservation {
  evaluationId: string;
  createdAt: string;
  topic: string;
  mastery: number;
  relevance: number;
  difficulty: number;
  confidence: number;
  evidenceMultiplier: number;
  problemDifficulty: string;
  strengths: string[];
  mistakes: string[];
  contribution: number;
  evidenceWeight: number;
}

export interface TopicSkillProfile {
  topic: string;
  /** Display score 0–100 (or display_scale) */
  score: number;
  /** 0–1 confidence in the score */
  confidence: number;
  questions_attempted: number;
  effective_question_count: number;
  average_difficulty: number;
  recent_score: number;
  trend: Trend;
  trend_series: number[];
  raw_mastery_score: number;
  evidence_factor: number;
  by_difficulty: {
    easy: number | null;
    medium: number | null;
    hard: number | null;
  };
  strong_areas: string[];
  weak_areas: string[];
}

export interface SkillProfile {
  overall_score: number;
  overall_confidence: number;
  total_evaluations: number;
  categories: Record<string, TopicSkillProfile[]>;
  uncategorized: TopicSkillProfile[];
  topics: TopicSkillProfile[];
  generated_at: string;
  scoring_version: number;
}
