import { z } from "zod";
import {
  AiEvaluationOutputSchema,
  ErrorItemSchema,
  SolutionStyleSchema,
  TopicScoreSchema,
} from "./evaluation";

const unitInterval = z.number().min(0).max(1);

/**
 * Groq (unlike OpenAI) doesn't support strict `zodResponseFormat` structured
 * outputs, so the single big AiEvaluationOutputSchema call is split into 3
 * smaller calls — each schema below derives its shape from the pieces of
 * AiEvaluationOutputSchema it covers, rather than redefining them.
 */

/** Call 1: problem understanding + topic identification (no scoring yet). */
export const GroqCall1Schema = z.object({
  problem: AiEvaluationOutputSchema.shape.problem,
  topics: z
    .array(
      TopicScoreSchema.pick({
        topic: true,
        relevance_weight: true,
        difficulty_weight: true,
      })
    )
    .min(1)
    .max(12),
  problem_characteristics: AiEvaluationOutputSchema.shape.problem_characteristics,
  difficulty_dimensions: AiEvaluationOutputSchema.shape.difficulty_dimensions,
  overall_problem_difficulty_score: unitInterval,
});
export type GroqCall1Output = z.infer<typeof GroqCall1Schema>;

/** Call 2: score the submission against the topics Call 1 identified. */
export const GroqCall2Schema = z.object({
  analysis: AiEvaluationOutputSchema.shape.analysis,
  complexity: AiEvaluationOutputSchema.shape.complexity,
  topics_scoring: z
    .array(
      TopicScoreSchema.pick({
        topic: true,
        mastery_score: true,
        confidence: true,
        evidence: true,
        mistakes: true,
        strengths: true,
      })
    )
    .min(1)
    .max(12),
  overall: z.object({
    solution_score: unitInterval,
    confidence: unitInterval,
  }),
});
export type GroqCall2Output = z.infer<typeof GroqCall2Schema>;

/** Call 3: behavioral read + feedback, given Call 2's scores. */
export const GroqCall3Schema = z.object({
  behavioral_metrics: AiEvaluationOutputSchema.shape.behavioral_metrics,
  score_weights: AiEvaluationOutputSchema.shape.score_weights,
  solution_style: SolutionStyleSchema,
  errors: z.array(ErrorItemSchema),
  feedback: AiEvaluationOutputSchema.shape.feedback,
});
export type GroqCall3Output = z.infer<typeof GroqCall3Schema>;
