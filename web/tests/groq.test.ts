import { describe, it, expect, vi, beforeEach } from "vitest";
import type OpenAI from "openai";
import { runGroqEvaluation } from "../src/lib/core/ai/groq";
import { AiEvaluationOutputSchema } from "../src/lib/core/schemas/evaluation";
import { DEFAULT_CONFIG } from "../src/lib/core/schemas/config";
import type { GroqCall1Output } from "../src/lib/core/schemas/groq-calls";
import { __resetGroqRateLimiterForTests } from "../src/lib/core/ai/rate-limiter";

const CALL1: GroqCall1Output = {
  problem: {
    title: "Two Sum",
    url: "https://leetcode.com/problems/two-sum/",
    difficulty: "easy",
    description_summary: "Find two indices summing to target",
    constraints_summary: ["2 <= n <= 1e4"],
  },
  topics: [
    { topic: "hash-table", relevance_weight: 0.9, difficulty_weight: 0.3 },
    { topic: "arrays", relevance_weight: 0.7, difficulty_weight: 0.2 },
  ],
  problem_characteristics: {
    implementation_difficulty: 0.2,
    reasoning_difficulty: 0.2,
    pattern_recognition_difficulty: 0.3,
    mathematical_difficulty: 0.1,
    optimization_difficulty: 0.2,
  },
  difficulty_dimensions: {
    conceptual: 0.2,
    implementation: 0.2,
    optimization: 0.2,
    pattern_recognition: 0.3,
    mathematics: 0.1,
    edge_cases: 0.2,
  },
  overall_problem_difficulty_score: 0.25,
};

const dimension = { score: 0.8, weight: 0.1, reason: "ok" };

function makeCall2(overrides: { topics?: string[] } = {}) {
  const topics = overrides.topics ?? ["hash-table", "arrays"];
  return {
    analysis: {
      correctness: { score: 0.9, confidence: 0.9, reason: "correct" },
      solution_quality: dimension,
      algorithmic_reasoning: dimension,
      data_structure_selection: dimension,
      edge_case_handling: dimension,
      code_quality: dimension,
      readability: dimension,
      space_efficiency: dimension,
      time_efficiency: dimension,
      optimality: dimension,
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
      complexity_reasoning: "single pass",
    },
    topics_scoring: topics.map((topic) => ({
      topic,
      mastery_score: 0.85,
      confidence: 0.9,
      evidence: "used correctly",
      mistakes: [],
      strengths: ["clean"],
    })),
    overall: { solution_score: 0.88, confidence: 0.9 },
  };
}

const CALL3 = {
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
  feedback: {
    summary: "Strong solution",
    what_was_done_well: ["One-pass hash map"],
    what_could_be_improved: [],
    better_approach: "",
    recommended_topics_to_practice: [],
  },
};

function jsonResponse(body: unknown) {
  return { choices: [{ message: { content: JSON.stringify(body) } }] };
}

function fakeClient(responses: unknown[]) {
  const create = vi.fn();
  responses.forEach((r) => create.mockResolvedValueOnce(jsonResponse(r)));
  return { chat: { completions: { create } } } as unknown as OpenAI;
}

const submission = {
  language: "python",
  code: "def twoSum(nums, target): pass",
  title: "Two Sum",
  url: "https://leetcode.com/problems/two-sum/",
  description: "Find two numbers that add up to target",
};

describe("runGroqEvaluation", () => {
  // Fresh token bucket per test — otherwise the file's cumulative call count
  // can cross the shared 25 RPM cap and make an unrelated test wait ~2.4s.
  beforeEach(() => {
    __resetGroqRateLimiterForTests();
  });

  it("runs all 3 calls and assembles a valid AiEvaluationOutput on a cache miss", async () => {
    const client = fakeClient([CALL1, makeCall2(), CALL3]);
    const saveProblemCache = vi.fn().mockResolvedValue(undefined);

    const result = await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => null,
      saveProblemCache,
    });

    expect(AiEvaluationOutputSchema.safeParse(result).success).toBe(true);
    expect(result.topics.map((t) => t.topic).sort()).toEqual(["arrays", "hash-table"]);
    expect(result.topics.find((t) => t.topic === "hash-table")?.relevance_weight).toBe(0.9);
    expect(result.topics.find((t) => t.topic === "hash-table")?.mastery_score).toBe(0.85);
    expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(3);
    expect(saveProblemCache).toHaveBeenCalledWith("fp123", CALL1);
  });

  it("does not clamp temperature for the groq provider (only gemini needs [0,1])", async () => {
    const client = fakeClient([CALL1, makeCall2(), CALL3]);

    await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile", temperature: 1.8 },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => null,
    });

    const create = client.chat.completions.create as ReturnType<typeof vi.fn>;
    expect(create.mock.calls[0][0].temperature).toBe(1.8);
  });

  it("skips Call 1 on a cache hit", async () => {
    const client = fakeClient([makeCall2(), CALL3]);
    const saveProblemCache = vi.fn();

    const result = await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => CALL1,
      saveProblemCache,
    });

    expect(AiEvaluationOutputSchema.safeParse(result).success).toBe(true);
    expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(2);
    expect(saveProblemCache).not.toHaveBeenCalled();
  });

  it("drops a topic Call 2 didn't score instead of crashing", async () => {
    const client = fakeClient([CALL1, makeCall2({ topics: ["hash-table"] }), CALL3]);

    const result = await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => null,
    });

    expect(result.topics.map((t) => t.topic)).toEqual(["hash-table"]);
  });

  it("names the failing call after exhausting all 3 attempts", async () => {
    // CALL1 succeeds; call 2 fails schema validation on every one of its 3 attempts.
    const client = fakeClient([
      CALL1,
      { not: "the right shape" },
      { not: "the right shape" },
      { not: "the right shape" },
    ]);

    await expect(
      runGroqEvaluation({
        config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
        submission,
        fingerprint: "fp123",
        client,
        getCachedProblemData: async () => null,
      })
    ).rejects.toThrow(/call 2\/3.*failed validation after 3 attempts/);

    expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(4);
  });

  it("throws a clear error on invalid JSON content after exhausting all 3 attempts", async () => {
    const create = vi.fn().mockResolvedValue({
      choices: [{ message: { content: "not json{{{" } }],
    });
    const client = { chat: { completions: { create } } } as unknown as OpenAI;

    await expect(
      runGroqEvaluation({
        config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
        submission,
        fingerprint: "fp123",
        client,
        getCachedProblemData: async () => null,
      })
    ).rejects.toThrow(/did not return valid JSON after 3 attempts/);

    expect(create).toHaveBeenCalledTimes(3);
  });

  it("retries after a schema validation failure and succeeds with a repair prompt", async () => {
    const client = fakeClient([
      CALL1,
      { not: "the right shape" }, // call 2, attempt 1: fails
      makeCall2(), // call 2, attempt 2: succeeds
      CALL3,
    ]);

    const result = await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => null,
    });

    expect(AiEvaluationOutputSchema.safeParse(result).success).toBe(true);
    expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(4);

    // The retried call's prompt should include the validation error for self-correction.
    const create = client.chat.completions.create as ReturnType<typeof vi.fn>;
    const secondCall2Attempt = create.mock.calls[2][0];
    const userMessage = secondCall2Attempt.messages.find(
      (m: { role: string }) => m.role === "user"
    );
    expect(userMessage.content).toMatch(/failed schema validation/);
  });

  it("retries after invalid JSON and succeeds on the next attempt", async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(CALL1))
      .mockResolvedValueOnce({ choices: [{ message: { content: "not json{{{" } }] })
      .mockResolvedValueOnce(jsonResponse(makeCall2()))
      .mockResolvedValueOnce(jsonResponse(CALL3));
    const client = { chat: { completions: { create } } } as unknown as OpenAI;

    const result = await runGroqEvaluation({
      config: { ...DEFAULT_CONFIG, model: "llama-3.3-70b-versatile" },
      submission,
      fingerprint: "fp123",
      client,
      getCachedProblemData: async () => null,
    });

    expect(AiEvaluationOutputSchema.safeParse(result).success).toBe(true);
    expect(create).toHaveBeenCalledTimes(4);
  });
});
