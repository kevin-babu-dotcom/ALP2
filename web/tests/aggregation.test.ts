import { describe, it, expect } from "vitest";
import {
  aggregateTopicScores,
  buildSkillProfile,
  getTopicProfile,
} from "../src/lib/core/aggregation/topic-scores";
import { makeEvaluation } from "./fixtures";
import { v4 as uuid } from "uuid";

describe("topic aggregation", () => {
  const now = new Date("2026-08-01T00:00:00.000Z");

  it("aggregates multiple evaluations per topic", () => {
    const evals = [
      makeEvaluation({
        id: uuid(),
        createdAt: "2026-06-01T00:00:00.000Z",
        ai: {
          topics: [
            {
              topic: "dynamic-programming",
              relevance_weight: 0.9,
              mastery_score: 0.5,
              difficulty_weight: 0.7,
              confidence: 0.9,
              evidence: "basic 1d dp",
              mistakes: ["missed base case"],
              strengths: ["memoization"],
            },
          ],
        },
      }),
      makeEvaluation({
        id: uuid(),
        createdAt: "2026-07-01T00:00:00.000Z",
        ai: {
          topics: [
            {
              topic: "dynamic-programming",
              relevance_weight: 0.95,
              mastery_score: 0.8,
              difficulty_weight: 0.75,
              confidence: 0.9,
              evidence: "interval dp attempt",
              mistakes: [],
              strengths: ["state transitions"],
            },
          ],
        },
      }),
    ];

    const profiles = aggregateTopicScores(evals, { evidenceScale: 5, now });
    const dp = profiles.find((p) => p.topic === "dynamic-programming");
    expect(dp).toBeDefined();
    expect(dp!.questions_attempted).toBe(2);
    expect(dp!.effective_question_count).toBeGreaterThan(0);
    expect(dp!.score).toBeGreaterThan(0);
    expect(dp!.score).toBeLessThan(100); // evidence factor
  });

  it("does not grant high score from one easy problem", () => {
    const evals = [
      makeEvaluation({
        id: uuid(),
        ai: {
          problem: {
            title: "Two Sum",
            url: null,
            difficulty: "easy",
            description_summary: "x",
            constraints_summary: [],
          },
          topics: [
            {
              topic: "arrays",
              relevance_weight: 1,
              mastery_score: 1,
              difficulty_weight: 0.2,
              confidence: 1,
              evidence: "perfect",
              mistakes: [],
              strengths: [],
            },
          ],
        },
      }),
    ];

    const profile = getTopicProfile(evals, "arrays", {
      evidenceScale: 5,
      now,
    });
    expect(profile).toBeDefined();
    expect(profile!.score).toBeLessThan(40);
  });

  it("reduces evidence for duplicate attempts", () => {
    const first = makeEvaluation({
      id: uuid(),
      priorAttempts: 0,
      ai: {
        topics: [
          {
            topic: "hash-table",
            relevance_weight: 1,
            mastery_score: 0.9,
            difficulty_weight: 0.5,
            confidence: 1,
            evidence: "",
            mistakes: [],
            strengths: [],
          },
        ],
      },
    });
    const second = makeEvaluation({
      id: uuid(),
      priorAttempts: 3,
      ai: {
        topics: [
          {
            topic: "hash-table",
            relevance_weight: 1,
            mastery_score: 1,
            difficulty_weight: 0.5,
            confidence: 1,
            evidence: "",
            mistakes: [],
            strengths: [],
          },
        ],
      },
    });

    const withDup = aggregateTopicScores([first, second], { now });
    const withoutDup = aggregateTopicScores([first], { now });

    const a = withDup.find((p) => p.topic === "hash-table")!;
    const b = withoutDup.find((p) => p.topic === "hash-table")!;

    // Duplicate should not massively inflate effective count
    expect(a.effective_question_count).toBeLessThan(b.effective_question_count + 0.3);
  });
});

describe("skill profile", () => {
  const now = new Date("2026-08-01T00:00:00.000Z");

  it("builds categorized profile", () => {
    const evals = [
      makeEvaluation({ id: uuid(), createdAt: "2026-07-15T00:00:00.000Z" }),
      makeEvaluation({
        id: uuid(),
        createdAt: "2026-07-20T00:00:00.000Z",
        ai: {
          topics: [
            {
              topic: "dynamic-programming",
              relevance_weight: 0.9,
              mastery_score: 0.7,
              difficulty_weight: 0.8,
              confidence: 0.85,
              evidence: "dp",
              mistakes: ["interval dp"],
              strengths: ["1d dp"],
            },
            {
              topic: "memoization",
              relevance_weight: 0.6,
              mastery_score: 0.75,
              difficulty_weight: 0.5,
              confidence: 0.8,
              evidence: "memo",
              mistakes: [],
              strengths: [],
            },
          ],
        },
      }),
    ];

    const profile = buildSkillProfile(evals, { now });
    expect(profile.total_evaluations).toBe(2);
    expect(profile.topics.length).toBeGreaterThan(0);
    expect(profile.overall_score).toBeGreaterThanOrEqual(0);
    expect(profile.categories["Data Structures"] || profile.categories["Algorithms"]).toBeTruthy();
  });

  it("returns null for unknown topic", () => {
    const evals = [makeEvaluation({ id: uuid() })];
    expect(getTopicProfile(evals, "network-flow")).toBeNull();
  });
});
