import { z } from "zod";
import { DIFFICULTIES, ERROR_TYPES, TOPICS } from "./taxonomy";

const unitInterval = z.number().min(0).max(1);

export const AiProviderSchema = z.enum(["openai", "groq", "gemini"]);
export type AiProvider = z.infer<typeof AiProviderSchema>;

/**
 * OpenAI Structured Outputs requires every property to be required.
 * Use `.nullable()` for optional values — never bare `.optional()` / `.default()`.
 */
export const TopicScoreSchema = z.object({
  topic: z.enum(TOPICS),
  relevance_weight: unitInterval,
  mastery_score: unitInterval,
  difficulty_weight: unitInterval,
  confidence: unitInterval,
  evidence: z.string(),
  mistakes: z.array(z.string()),
  strengths: z.array(z.string()),
});

export const DimensionScoreSchema = z.object({
  score: unitInterval,
  weight: unitInterval,
  reason: z.string(),
});

export const CorrectnessSchema = z.object({
  score: unitInterval,
  confidence: unitInterval,
  reason: z.string(),
});

export const SolutionStyleSchema = z.object({
  brute_force_reasoning: z.boolean(),
  optimized_reasoning: z.boolean(),
  pattern_recognition: z.boolean(),
  correct_data_structure_selection: z.boolean(),
  correct_algorithm_selection: z.boolean(),
  clean_implementation: z.boolean(),
  unnecessary_complexity: z.boolean(),
  overengineering: z.boolean(),
  underengineering: z.boolean(),
  edge_case_awareness: z.boolean(),
  space_time_tradeoff_awareness: z.boolean(),
});

export const ErrorItemSchema = z.object({
  type: z.enum(ERROR_TYPES),
  severity: unitInterval,
  description: z.string(),
  topics_affected: z.array(z.string()),
});

/** Schema for raw AI structured output (before local post-processing) */
export const AiEvaluationOutputSchema = z.object({
  problem: z.object({
    title: z.string(),
    url: z.string().nullable(),
    difficulty: z.enum(DIFFICULTIES),
    description_summary: z.string(),
    constraints_summary: z.array(z.string()),
  }),

  analysis: z.object({
    correctness: CorrectnessSchema,
    solution_quality: DimensionScoreSchema,
    algorithmic_reasoning: DimensionScoreSchema,
    data_structure_selection: DimensionScoreSchema,
    edge_case_handling: DimensionScoreSchema,
    code_quality: DimensionScoreSchema,
    readability: DimensionScoreSchema,
    space_efficiency: DimensionScoreSchema,
    time_efficiency: DimensionScoreSchema,
    optimality: DimensionScoreSchema,
  }),

  complexity: z.object({
    claimed_time_complexity: z.string().nullable(),
    estimated_time_complexity: z.string(),
    optimal_time_complexity: z.string(),
    time_complexity_score: unitInterval,
    claimed_space_complexity: z.string().nullable(),
    estimated_space_complexity: z.string(),
    optimal_space_complexity: z.string(),
    space_complexity_score: unitInterval,
    is_time_optimal: z.boolean(),
    is_space_optimal: z.boolean(),
    complexity_reasoning: z.string(),
  }),

  topics: z.array(TopicScoreSchema).min(1).max(12),

  problem_characteristics: z.object({
    implementation_difficulty: unitInterval,
    reasoning_difficulty: unitInterval,
    pattern_recognition_difficulty: unitInterval,
    mathematical_difficulty: unitInterval,
    optimization_difficulty: unitInterval,
  }),

  difficulty_dimensions: z.object({
    conceptual: unitInterval,
    implementation: unitInterval,
    optimization: unitInterval,
    pattern_recognition: unitInterval,
    mathematics: unitInterval,
    edge_cases: unitInterval,
  }),

  behavioral_metrics: z.object({
    solution_is_bruteforce: z.boolean(),
    solution_uses_known_pattern: z.boolean(),
    solution_is_optimal: z.boolean(),
    unnecessary_complexity: z.boolean(),
    possible_overengineering: z.boolean(),
    underengineering: z.boolean(),
    demonstrates_pattern_recognition: z.boolean(),
    correct_data_structure_selection: z.boolean(),
    correct_algorithm_selection: z.boolean(),
    clean_implementation: z.boolean(),
    edge_case_awareness: z.boolean(),
    space_time_tradeoff_awareness: z.boolean(),
  }),

  score_weights: z.object({
    correctness: unitInterval,
    algorithm_selection: unitInterval,
    data_structure_selection: unitInterval,
    time_complexity: unitInterval,
    space_complexity: unitInterval,
    implementation: unitInterval,
    edge_cases: unitInterval,
    readability: unitInterval,
  }),

  solution_style: SolutionStyleSchema,

  errors: z.array(ErrorItemSchema),

  overall: z.object({
    problem_difficulty_score: unitInterval,
    solution_score: unitInterval,
    weighted_score: unitInterval,
    confidence: unitInterval,
  }),

  feedback: z.object({
    summary: z.string(),
    what_was_done_well: z.array(z.string()),
    what_could_be_improved: z.array(z.string()),
    better_approach: z.string(),
    recommended_topics_to_practice: z.array(z.string()),
  }),
});

export type AiEvaluationOutput = z.infer<typeof AiEvaluationOutputSchema>;

/** Full immutable evaluation record stored on disk (more lenient for evolution) */
export const EvaluationRecordSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string().datetime({ offset: true }).or(z.string()),
  schema_version: z.number().int().positive(),
  scoring_version: z.number().int().positive(),
  prompt_version: z.number().int().positive(),

  problem: z.object({
    title: z.string(),
    url: z.string().nullable().optional(),
    difficulty: z.enum(DIFFICULTIES),
    description_summary: z.string(),
    constraints_summary: z.array(z.string()).default([]),
    raw_description: z.string().optional(),
    raw_constraints: z.string().optional(),
  }),

  submission: z.object({
    language: z.string(),
    code: z.string(),
    self_reported_time_minutes: z.number().nonnegative().nullable().optional(),
    notes: z.string().nullable().optional(),
  }),

  analysis: AiEvaluationOutputSchema.shape.analysis,
  complexity: AiEvaluationOutputSchema.shape.complexity,
  topics: z.array(TopicScoreSchema),
  problem_characteristics: AiEvaluationOutputSchema.shape.problem_characteristics,
  difficulty_dimensions: AiEvaluationOutputSchema.shape.difficulty_dimensions,
  behavioral_metrics: AiEvaluationOutputSchema.shape.behavioral_metrics,
  score_weights: AiEvaluationOutputSchema.shape.score_weights,
  solution_style: SolutionStyleSchema,
  errors: z.array(ErrorItemSchema),

  overall: z.object({
    problem_difficulty_score: unitInterval,
    solution_score: unitInterval,
    weighted_score: unitInterval,
    confidence: unitInterval,
    derived_solution_score: unitInterval.optional(),
  }),

  feedback: AiEvaluationOutputSchema.shape.feedback,

  duplicate_analysis: z.object({
    problem_fingerprint: z.string(),
    possible_duplicate: z.boolean(),
    similarity_group: z.string().nullable(),
    prior_attempt_count: z.number().int().nonnegative().default(0),
    evidence_multiplier: unitInterval.default(1),
  }),

  model: z.object({
    provider: AiProviderSchema,
    model: z.string(),
    prompt_version: z.string(),
  }),

  derived: z
    .object({
      contribution_by_topic: z
        .array(
          z.object({
            topic: z.string(),
            contribution: z.number(),
            evidence_weight: z.number(),
          })
        )
        .optional(),
    })
    .optional(),
});

export type EvaluationRecord = z.infer<typeof EvaluationRecordSchema>;
export type TopicScore = z.infer<typeof TopicScoreSchema>;

export const SCHEMA_VERSION = 1;
export const SCORING_VERSION = 1;
export const PROMPT_VERSION = 1;

/** Validate that score weights sum approximately to 1 */
export function validateScoreWeights(
  weights: z.infer<typeof AiEvaluationOutputSchema>["score_weights"],
  tolerance = 0.05
): { valid: boolean; sum: number; normalized: typeof weights } {
  const keys = Object.keys(weights) as (keyof typeof weights)[];
  const sum = keys.reduce((acc, k) => acc + weights[k], 0);

  if (sum <= 0) {
    const equal = 1 / keys.length;
    const normalized = Object.fromEntries(keys.map((k) => [k, equal])) as typeof weights;
    return { valid: false, sum, normalized };
  }

  const normalized = Object.fromEntries(
    keys.map((k) => [k, weights[k] / sum])
  ) as typeof weights;

  return {
    valid: Math.abs(sum - 1) <= tolerance,
    sum,
    normalized,
  };
}

/**
 * Deterministic overall solution score from weighted dimensions.
 * Prefer this over the AI's overall.solution_score when available.
 */
export function computeDerivedSolutionScore(
  analysis: AiEvaluationOutput["analysis"],
  weights: AiEvaluationOutput["score_weights"]
): number {
  const { normalized } = validateScoreWeights(weights);

  const dimensionScores: Record<keyof typeof normalized, number> = {
    correctness: analysis.correctness.score,
    algorithm_selection: analysis.algorithmic_reasoning.score,
    data_structure_selection: analysis.data_structure_selection.score,
    time_complexity: analysis.time_efficiency.score,
    space_complexity: analysis.space_efficiency.score,
    implementation: analysis.code_quality.score,
    edge_cases: analysis.edge_case_handling.score,
    readability: analysis.readability.score,
  };

  let score = 0;
  for (const key of Object.keys(normalized) as (keyof typeof normalized)[]) {
    score += dimensionScores[key] * normalized[key];
  }
  return clamp01(score);
}

export function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function toDisplayScore(normalized: number, scale = 100): number {
  return Math.round(clamp01(normalized) * scale * 10) / 10;
}
