import { describe, it, expect } from "vitest";
import {
  AiEvaluationOutputSchema,
  EvaluationRecordSchema,
  validateScoreWeights,
  computeDerivedSolutionScore,
  clamp01,
  toDisplayScore,
} from "../src/lib/core/schemas/evaluation";
import { isValidTopic, TOPICS } from "../src/lib/core/schemas/taxonomy";
import { makeAiOutput, makeEvaluation } from "./fixtures";

describe("taxonomy", () => {
  it("has unique kebab-case topics", () => {
    const set = new Set(TOPICS);
    expect(set.size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(t).toMatch(/^[a-z][a-z0-9-]*$/);
    }
  });

  it("validates known topics", () => {
    expect(isValidTopic("dynamic-programming")).toBe(true);
    expect(isValidTopic("not-a-real-topic")).toBe(false);
  });
});

describe("score weights", () => {
  it("accepts weights that sum to 1", () => {
    const weights = {
      correctness: 0.25,
      algorithm_selection: 0.2,
      data_structure_selection: 0.15,
      time_complexity: 0.15,
      space_complexity: 0.05,
      implementation: 0.1,
      edge_cases: 0.05,
      readability: 0.05,
    };
    const r = validateScoreWeights(weights);
    expect(r.valid).toBe(true);
    expect(r.sum).toBeCloseTo(1, 5);
  });

  it("normalizes weights that do not sum to 1", () => {
    const weights = {
      correctness: 2,
      algorithm_selection: 2,
      data_structure_selection: 0,
      time_complexity: 0,
      space_complexity: 0,
      implementation: 0,
      edge_cases: 0,
      readability: 0,
    };
    const r = validateScoreWeights(weights);
    expect(r.valid).toBe(false);
    expect(r.normalized.correctness).toBeCloseTo(0.5);
    expect(r.normalized.algorithm_selection).toBeCloseTo(0.5);
  });

  it("handles all-zero weights", () => {
    const weights = {
      correctness: 0,
      algorithm_selection: 0,
      data_structure_selection: 0,
      time_complexity: 0,
      space_complexity: 0,
      implementation: 0,
      edge_cases: 0,
      readability: 0,
    };
    const r = validateScoreWeights(weights);
    expect(r.valid).toBe(false);
    const sum = Object.values(r.normalized).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1);
  });
});

describe("derived solution score", () => {
  it("computes weighted average", () => {
    const ai = makeAiOutput();
    const score = computeDerivedSolutionScore(ai.analysis, ai.score_weights);
    expect(score).toBeGreaterThan(0.8);
    expect(score).toBeLessThanOrEqual(1);
  });
});

describe("AiEvaluationOutputSchema", () => {
  it("parses valid fixture", () => {
    const ai = makeAiOutput();
    const parsed = AiEvaluationOutputSchema.safeParse(ai);
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid topic", () => {
    const ai = makeAiOutput({
      topics: [
        {
          topic: "not-real" as "arrays",
          relevance_weight: 1,
          mastery_score: 1,
          difficulty_weight: 1,
          confidence: 1,
          evidence: "",
          mistakes: [],
          strengths: [],
        },
      ],
    });
    const parsed = AiEvaluationOutputSchema.safeParse(ai);
    expect(parsed.success).toBe(false);
  });

  it("rejects scores outside 0-1", () => {
    const ai = makeAiOutput();
    ai.analysis.correctness.score = 1.5;
    const parsed = AiEvaluationOutputSchema.safeParse(ai);
    expect(parsed.success).toBe(false);
  });
});

describe("EvaluationRecordSchema", () => {
  it("parses built evaluation", () => {
    const record = makeEvaluation();
    const parsed = EvaluationRecordSchema.safeParse(record);
    expect(parsed.success).toBe(true);
  });
});

describe("clamp / display", () => {
  it("clamps to unit interval", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(0.5)).toBe(0.5);
  });

  it("converts to display scale", () => {
    expect(toDisplayScore(0.923, 100)).toBe(92.3);
    expect(toDisplayScore(1, 100)).toBe(100);
  });
});
