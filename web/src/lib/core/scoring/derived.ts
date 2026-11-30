import type { AiEvaluationOutput, AiProvider } from "../schemas/evaluation";
import {
  clamp01,
  computeDerivedSolutionScore,
  validateScoreWeights,
} from "../schemas/evaluation";
import {
  duplicateEvidenceMultiplier,
  problemFingerprint,
} from "../utils/fingerprint";
import type { EvaluationRecord } from "../schemas/evaluation";
import {
  PROMPT_VERSION,
  SCHEMA_VERSION,
  SCORING_VERSION,
} from "../schemas/evaluation";
import { observationContribution } from "../aggregation/evidence";

export interface SubmissionInput {
  language: string;
  code: string;
  self_reported_time_minutes?: number | null;
  notes?: string | null;
  title?: string;
  url?: string | null;
  description?: string;
  constraints?: string;
}

export interface DuplicateInfo {
  fingerprint: string;
  priorAttemptCount: number;
  possibleDuplicate: boolean;
  similarityGroup: string | null;
}

/**
 * Post-process AI output into a full immutable EvaluationRecord.
 * Deterministic fields are computed here, not trusted from the model alone.
 */
export function buildEvaluationRecord(params: {
  id: string;
  createdAt: string;
  ai: AiEvaluationOutput;
  submission: SubmissionInput;
  duplicate: DuplicateInfo;
  model: string;
  provider: AiProvider;
}): EvaluationRecord {
  const { id, createdAt, ai, submission, duplicate, model, provider } = params;

  const weightsResult = validateScoreWeights(ai.score_weights);
  const score_weights = weightsResult.normalized;

  const derived_solution_score = computeDerivedSolutionScore(
    ai.analysis,
    score_weights
  );

  // Prefer derived score; keep AI overall for reference but align weighted
  const overall = {
    problem_difficulty_score: clamp01(ai.overall.problem_difficulty_score),
    solution_score: clamp01(ai.overall.solution_score),
    weighted_score: clamp01(
      derived_solution_score * 0.7 +
        ai.overall.problem_difficulty_score * 0.15 +
        (ai.complexity.is_time_optimal ? 0.1 : 0) +
        (ai.complexity.is_space_optimal ? 0.05 : 0)
    ),
    confidence: clamp01(ai.overall.confidence),
    derived_solution_score,
  };

  const evidenceMultiplier = duplicateEvidenceMultiplier(
    duplicate.priorAttemptCount
  );

  const contribution_by_topic = ai.topics.map((t) => ({
    topic: t.topic,
    contribution: observationContribution({
      mastery: t.mastery_score,
      relevance: t.relevance_weight,
      difficulty: t.difficulty_weight,
      confidence: t.confidence,
      evidenceMultiplier,
    }),
    evidence_weight:
      t.relevance_weight *
      t.difficulty_weight *
      t.confidence *
      evidenceMultiplier,
  }));

  return {
    id,
    created_at: createdAt,
    schema_version: SCHEMA_VERSION,
    scoring_version: SCORING_VERSION,
    prompt_version: PROMPT_VERSION,

    problem: {
      title: ai.problem.title || submission.title || "Untitled",
      url: ai.problem.url ?? submission.url ?? null,
      difficulty: ai.problem.difficulty,
      description_summary: ai.problem.description_summary,
      constraints_summary: ai.problem.constraints_summary ?? [],
      raw_description: submission.description,
      raw_constraints: submission.constraints,
    },

    submission: {
      language: submission.language,
      code: submission.code,
      self_reported_time_minutes:
        submission.self_reported_time_minutes ?? null,
      notes: submission.notes ?? null,
    },

    analysis: ai.analysis,
    complexity: ai.complexity,
    topics: ai.topics,
    problem_characteristics: ai.problem_characteristics,
    difficulty_dimensions: ai.difficulty_dimensions,
    behavioral_metrics: {
      ...ai.behavioral_metrics,
      underengineering: ai.behavioral_metrics.underengineering ?? false,
      demonstrates_pattern_recognition:
        ai.behavioral_metrics.demonstrates_pattern_recognition ?? false,
      correct_data_structure_selection:
        ai.behavioral_metrics.correct_data_structure_selection ?? false,
      correct_algorithm_selection:
        ai.behavioral_metrics.correct_algorithm_selection ?? false,
      clean_implementation: ai.behavioral_metrics.clean_implementation ?? false,
      edge_case_awareness: ai.behavioral_metrics.edge_case_awareness ?? false,
      space_time_tradeoff_awareness:
        ai.behavioral_metrics.space_time_tradeoff_awareness ?? false,
    },
    score_weights,
    solution_style: ai.solution_style,
    errors: ai.errors,
    overall,
    feedback: ai.feedback,

    duplicate_analysis: {
      problem_fingerprint: duplicate.fingerprint,
      possible_duplicate: duplicate.possibleDuplicate,
      similarity_group: duplicate.similarityGroup,
      prior_attempt_count: duplicate.priorAttemptCount,
      evidence_multiplier: evidenceMultiplier,
    },

    model: {
      provider,
      model,
      prompt_version: String(PROMPT_VERSION),
    },

    derived: {
      contribution_by_topic,
    },
  };
}

export function computeFingerprintFromSubmission(
  submission: SubmissionInput
): string {
  return problemFingerprint({
    title: submission.title,
    url: submission.url,
    description: submission.description,
    constraints: submission.constraints,
  });
}

/** Basic complexity string normalization for display/tests */
export { normalizeComplexity, complexityMatches } from "../utils/complexity";
