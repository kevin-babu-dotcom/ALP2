import type {
  AiEvaluationOutput,
  AiProvider,
  EvaluationRecord,
} from "../src/lib/core/schemas/evaluation";
import { buildEvaluationRecord } from "../src/lib/core/scoring/derived";

export function makeAiOutput(
  overrides: Partial<AiEvaluationOutput> = {}
): AiEvaluationOutput {
  const base: AiEvaluationOutput = {
    problem: {
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      difficulty: "easy",
      description_summary: "Find two indices that sum to target",
      constraints_summary: ["n >= 2", "exactly one solution"],
    },
    analysis: {
      correctness: { score: 1, confidence: 0.95, reason: "Correct hash map solution" },
      solution_quality: { score: 0.9, weight: 0.1, reason: "Clean" },
      algorithmic_reasoning: { score: 0.92, weight: 0.2, reason: "O(n) one-pass" },
      data_structure_selection: { score: 0.95, weight: 0.2, reason: "Hash map" },
      edge_case_handling: { score: 0.85, weight: 0.1, reason: "Assumes unique" },
      code_quality: { score: 0.88, weight: 0.1, reason: "Readable" },
      readability: { score: 0.9, weight: 0.05, reason: "Clear names" },
      space_efficiency: { score: 0.8, weight: 0.05, reason: "O(n) space" },
      time_efficiency: { score: 0.95, weight: 0.15, reason: "Optimal" },
      optimality: { score: 0.95, weight: 0.05, reason: "Optimal" },
    },
    complexity: {
      claimed_time_complexity: "O(n)",
      estimated_time_complexity: "O(n)",
      optimal_time_complexity: "O(n)",
      time_complexity_score: 1,
      claimed_space_complexity: "O(n)",
      estimated_space_complexity: "O(n)",
      optimal_space_complexity: "O(n)",
      space_complexity_score: 1,
      is_time_optimal: true,
      is_space_optimal: true,
      complexity_reasoning: "Single pass with hash map",
    },
    topics: [
      {
        topic: "hash-table",
        relevance_weight: 0.95,
        mastery_score: 0.9,
        difficulty_weight: 0.35,
        confidence: 0.95,
        evidence: "Used hash map for complement lookup",
        mistakes: [],
        strengths: ["one-pass hash map"],
      },
      {
        topic: "arrays",
        relevance_weight: 0.8,
        mastery_score: 0.85,
        difficulty_weight: 0.25,
        confidence: 0.9,
        evidence: "Index iteration over array",
        mistakes: [],
        strengths: ["correct indexing"],
      },
    ],
    problem_characteristics: {
      implementation_difficulty: 0.2,
      reasoning_difficulty: 0.3,
      pattern_recognition_difficulty: 0.4,
      mathematical_difficulty: 0.1,
      optimization_difficulty: 0.3,
    },
    difficulty_dimensions: {
      conceptual: 0.3,
      implementation: 0.2,
      optimization: 0.35,
      pattern_recognition: 0.4,
      mathematics: 0.1,
      edge_cases: 0.25,
    },
    behavioral_metrics: {
      solution_is_bruteforce: false,
      solution_uses_known_pattern: true,
      solution_is_optimal: true,
      unnecessary_complexity: false,
      possible_overengineering: false,
      underengineering: false,
      demonstrates_pattern_recognition: true,
      correct_data_structure_selection: true,
      correct_algorithm_selection: true,
      clean_implementation: true,
      edge_case_awareness: true,
      space_time_tradeoff_awareness: true,
    },
    score_weights: {
      correctness: 0.25,
      algorithm_selection: 0.2,
      data_structure_selection: 0.2,
      time_complexity: 0.15,
      space_complexity: 0.05,
      implementation: 0.05,
      edge_cases: 0.05,
      readability: 0.05,
    },
    solution_style: {
      brute_force_reasoning: false,
      optimized_reasoning: true,
      pattern_recognition: true,
      correct_data_structure_selection: true,
      correct_algorithm_selection: true,
      clean_implementation: true,
      unnecessary_complexity: false,
      overengineering: false,
      underengineering: false,
      edge_case_awareness: true,
      space_time_tradeoff_awareness: true,
    },
    errors: [],
    overall: {
      problem_difficulty_score: 0.25,
      solution_score: 0.92,
      weighted_score: 0.9,
      confidence: 0.93,
    },
    feedback: {
      summary: "Strong optimal hash map solution.",
      what_was_done_well: ["O(n) one-pass", "Correct complement lookup"],
      what_could_be_improved: ["Could mention edge case of duplicates"],
      better_approach: "",
      recommended_topics_to_practice: [],
    },
  };

  return deepMerge(base, overrides) as AiEvaluationOutput;
}

export function makeEvaluation(
  overrides: {
    id?: string;
    createdAt?: string;
    ai?: Partial<AiEvaluationOutput>;
    priorAttempts?: number;
    code?: string;
    provider?: AiProvider;
    model?: string;
  } = {}
): EvaluationRecord {
  const ai = makeAiOutput(overrides.ai);
  return buildEvaluationRecord({
    id: overrides.id ?? "11111111-1111-4111-8111-111111111111",
    createdAt: overrides.createdAt ?? new Date().toISOString(),
    ai,
    submission: {
      language: "python",
      code: overrides.code ?? "def twoSum(nums, target):\n    pass",
      title: ai.problem.title,
      url: ai.problem.url,
      description: "Find two numbers that add up to target",
      constraints: "2 <= n <= 1e4",
    },
    duplicate: {
      fingerprint: "abc123fingerprint",
      priorAttemptCount: overrides.priorAttempts ?? 0,
      possibleDuplicate: (overrides.priorAttempts ?? 0) > 0,
      similarityGroup: null,
    },
    model: overrides.model ?? "gpt-4o",
    provider: overrides.provider ?? "openai",
  });
}

function deepMerge(a: unknown, b: unknown): unknown {
  if (b === undefined) return a;
  if (Array.isArray(b)) return b;
  if (typeof b !== "object" || b === null) return b;
  if (typeof a !== "object" || a === null) return b;
  const out: Record<string, unknown> = { ...(a as object) };
  for (const [k, v] of Object.entries(b as object)) {
    out[k] = deepMerge((a as Record<string, unknown>)[k], v);
  }
  return out;
}
