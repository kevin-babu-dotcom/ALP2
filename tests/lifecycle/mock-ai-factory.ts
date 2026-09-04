import type { AiEvaluationOutput } from "../../src/schemas/evaluation.js";
import type { Topic } from "../../src/schemas/taxonomy.js";

export type TopicSpec = {
  topic: Topic;
  relevance_weight: number;
  mastery_score: number;
  difficulty_weight: number;
  confidence?: number;
  evidence?: string;
  mistakes?: string[];
  strengths?: string[];
};

export type MockAiSpec = {
  title: string;
  url?: string;
  difficulty: "easy" | "medium" | "hard" | "unknown";
  description_summary: string;
  constraints_summary?: string[];
  correctness: number;
  correctness_confidence?: number;
  correctness_reason?: string;
  algorithm?: number;
  data_structure?: number;
  edge_cases?: number;
  code_quality?: number;
  readability?: number;
  space_efficiency?: number;
  time_efficiency?: number;
  optimality?: number;
  solution_quality?: number;
  estimated_time: string;
  optimal_time: string;
  estimated_space: string;
  optimal_space: string;
  time_complexity_score?: number;
  space_complexity_score?: number;
  is_time_optimal?: boolean;
  is_space_optimal?: boolean;
  complexity_reasoning?: string;
  topics: TopicSpec[];
  problem_difficulty?: number;
  solution_score?: number;
  overall_confidence?: number;
  bruteforce?: boolean;
  known_pattern?: boolean;
  is_optimal?: boolean;
  unnecessary_complexity?: boolean;
  overengineering?: boolean;
  underengineering?: boolean;
  errors?: AiEvaluationOutput["errors"];
  score_weights?: Partial<AiEvaluationOutput["score_weights"]>;
  summary?: string;
  done_well?: string[];
  improve?: string[];
  better_approach?: string;
  practice?: string[];
  difficulty_dimensions?: Partial<AiEvaluationOutput["difficulty_dimensions"]>;
};

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function defaultWeights(
  difficulty: string,
  bruteforce: boolean
): AiEvaluationOutput["score_weights"] {
  if (bruteforce) {
    return {
      correctness: 0.2,
      algorithm_selection: 0.25,
      data_structure_selection: 0.1,
      time_complexity: 0.2,
      space_complexity: 0.05,
      implementation: 0.1,
      edge_cases: 0.05,
      readability: 0.05,
    };
  }
  if (difficulty === "hard") {
    return {
      correctness: 0.25,
      algorithm_selection: 0.25,
      data_structure_selection: 0.1,
      time_complexity: 0.15,
      space_complexity: 0.05,
      implementation: 0.1,
      edge_cases: 0.05,
      readability: 0.05,
    };
  }
  return {
    correctness: 0.25,
    algorithm_selection: 0.2,
    data_structure_selection: 0.15,
    time_complexity: 0.15,
    space_complexity: 0.05,
    implementation: 0.1,
    edge_cases: 0.05,
    readability: 0.05,
  };
}

/**
 * Build a complete schema-valid AI evaluation from a compact fixture spec.
 * Used only as the OpenAI boundary mock — production post-processing still runs.
 */
export function buildMockAiEvaluation(spec: MockAiSpec): AiEvaluationOutput {
  const c = clamp01(spec.correctness);
  const alg = clamp01(spec.algorithm ?? c * 0.95);
  const ds = clamp01(spec.data_structure ?? c * 0.9);
  const edge = clamp01(spec.edge_cases ?? c * 0.85);
  const cq = clamp01(spec.code_quality ?? 0.85);
  const read = clamp01(spec.readability ?? 0.85);
  const space = clamp01(spec.space_efficiency ?? 0.8);
  const time = clamp01(spec.time_efficiency ?? 0.85);
  const opt = clamp01(spec.optimality ?? time * 0.95);
  const sq = clamp01(spec.solution_quality ?? (c + alg + opt) / 3);

  const isTimeOpt =
    spec.is_time_optimal ??
    normalizeLoose(spec.estimated_time) === normalizeLoose(spec.optimal_time);
  const isSpaceOpt =
    spec.is_space_optimal ??
    normalizeLoose(spec.estimated_space) === normalizeLoose(spec.optimal_space);

  const weights = {
    ...defaultWeights(spec.difficulty, !!spec.bruteforce),
    ...spec.score_weights,
  };

  // Normalize weights to sum ~1
  const wSum = Object.values(weights).reduce((a, b) => a + b, 0);
  const score_weights = Object.fromEntries(
    Object.entries(weights).map(([k, v]) => [k, v / (wSum || 1)])
  ) as AiEvaluationOutput["score_weights"];

  const solution_score =
    spec.solution_score ??
    c * score_weights.correctness +
      alg * score_weights.algorithm_selection +
      ds * score_weights.data_structure_selection +
      time * score_weights.time_complexity +
      space * score_weights.space_complexity +
      cq * score_weights.implementation +
      edge * score_weights.edge_cases +
      read * score_weights.readability;

  const dimBase =
    spec.difficulty === "hard" ? 0.75 : spec.difficulty === "medium" ? 0.5 : 0.3;

  return {
    problem: {
      title: spec.title,
      url: spec.url ?? null,
      difficulty: spec.difficulty,
      description_summary: spec.description_summary,
      constraints_summary: spec.constraints_summary ?? [],
    },
    analysis: {
      correctness: {
        score: c,
        confidence: clamp01(spec.correctness_confidence ?? 0.9),
        reason: spec.correctness_reason ?? (c > 0.8 ? "Solution appears correct" : "Solution has correctness issues"),
      },
      solution_quality: { score: sq, weight: 0.1, reason: "Overall solution quality assessment" },
      algorithmic_reasoning: { score: alg, weight: 0.2, reason: "Algorithm choice and reasoning" },
      data_structure_selection: { score: ds, weight: 0.15, reason: "Data structure selection" },
      edge_case_handling: { score: edge, weight: 0.1, reason: "Edge case handling" },
      code_quality: { score: cq, weight: 0.1, reason: "Implementation quality" },
      readability: { score: read, weight: 0.05, reason: "Readability" },
      space_efficiency: { score: space, weight: 0.1, reason: "Space efficiency" },
      time_efficiency: { score: time, weight: 0.15, reason: "Time efficiency" },
      optimality: { score: opt, weight: 0.05, reason: "Optimality vs best known" },
    },
    complexity: {
      claimed_time_complexity: null,
      estimated_time_complexity: spec.estimated_time,
      optimal_time_complexity: spec.optimal_time,
      time_complexity_score: clamp01(
        spec.time_complexity_score ?? (isTimeOpt ? 1 : time)
      ),
      claimed_space_complexity: null,
      estimated_space_complexity: spec.estimated_space,
      optimal_space_complexity: spec.optimal_space,
      space_complexity_score: clamp01(
        spec.space_complexity_score ?? (isSpaceOpt ? 1 : space)
      ),
      is_time_optimal: isTimeOpt,
      is_space_optimal: isSpaceOpt,
      complexity_reasoning:
        spec.complexity_reasoning ??
        `Estimated ${spec.estimated_time} time, ${spec.estimated_space} space`,
    },
    topics: spec.topics.map((t) => ({
      topic: t.topic,
      relevance_weight: clamp01(t.relevance_weight),
      mastery_score: clamp01(t.mastery_score),
      difficulty_weight: clamp01(t.difficulty_weight),
      confidence: clamp01(t.confidence ?? 0.9),
      evidence: t.evidence ?? `Demonstrated ${t.topic}`,
      mistakes: t.mistakes ?? [],
      strengths: t.strengths ?? [],
    })),
    problem_characteristics: {
      implementation_difficulty: dimBase * 0.8,
      reasoning_difficulty: dimBase,
      pattern_recognition_difficulty: dimBase * 0.9,
      mathematical_difficulty: dimBase * 0.4,
      optimization_difficulty: dimBase * (spec.bruteforce ? 0.95 : 0.7),
    },
    difficulty_dimensions: {
      conceptual: dimBase,
      implementation: dimBase * 0.85,
      optimization: dimBase * (spec.bruteforce ? 0.95 : 0.7),
      pattern_recognition: dimBase * 0.9,
      mathematics: dimBase * 0.3,
      edge_cases: dimBase * 0.6,
      ...spec.difficulty_dimensions,
    },
    behavioral_metrics: {
      solution_is_bruteforce: !!spec.bruteforce,
      solution_uses_known_pattern: spec.known_pattern ?? !spec.bruteforce,
      solution_is_optimal: spec.is_optimal ?? isTimeOpt,
      unnecessary_complexity: !!spec.unnecessary_complexity,
      possible_overengineering: !!spec.overengineering,
      underengineering: !!spec.underengineering || !!spec.bruteforce,
      demonstrates_pattern_recognition: spec.known_pattern ?? !spec.bruteforce,
      correct_data_structure_selection: ds > 0.7,
      correct_algorithm_selection: alg > 0.7,
      clean_implementation: cq > 0.75,
      edge_case_awareness: edge > 0.7,
      space_time_tradeoff_awareness: space > 0.6 && time > 0.6,
    },
    score_weights,
    solution_style: {
      brute_force_reasoning: !!spec.bruteforce,
      optimized_reasoning: !spec.bruteforce && isTimeOpt,
      pattern_recognition: spec.known_pattern ?? !spec.bruteforce,
      correct_data_structure_selection: ds > 0.7,
      correct_algorithm_selection: alg > 0.7,
      clean_implementation: cq > 0.75,
      unnecessary_complexity: !!spec.unnecessary_complexity,
      overengineering: !!spec.overengineering,
      underengineering: !!spec.underengineering || !!spec.bruteforce,
      edge_case_awareness: edge > 0.7,
      space_time_tradeoff_awareness: !spec.bruteforce,
    },
    errors: spec.errors ?? [],
    overall: {
      problem_difficulty_score: clamp01(spec.problem_difficulty ?? dimBase),
      solution_score: clamp01(solution_score),
      weighted_score: clamp01(solution_score),
      confidence: clamp01(spec.overall_confidence ?? 0.9),
    },
    feedback: {
      summary:
        spec.summary ??
        (c > 0.85
          ? `Solid solution for ${spec.title}.`
          : c > 0.5
            ? `Partial solution for ${spec.title} with room to improve.`
            : `Incorrect or incomplete solution for ${spec.title}.`),
      what_was_done_well: spec.done_well ?? (c > 0.5 ? ["Attempted a reasonable approach"] : []),
      what_could_be_improved:
        spec.improve ??
        (c < 0.9 ? ["Review edge cases and optimal approach"] : []),
      better_approach: spec.better_approach ?? "",
      recommended_topics_to_practice: spec.practice ?? [],
    },
  };
}

function normalizeLoose(s: string): string {
  return s.replace(/\s+/g, "").toLowerCase();
}
