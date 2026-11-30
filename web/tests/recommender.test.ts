import { describe, it, expect, vi, beforeEach } from "vitest";
import { TOPICS } from "../src/lib/core/schemas/taxonomy";
import { makeEvaluation } from "./fixtures";

const loadAllEvaluations = vi.fn();
const getSeenProblemIds = vi.fn();
const findCandidateProblems = vi.fn();
const findAnyUnseenProblem = vi.fn();
const findAnyProblem = vi.fn();

vi.mock("../src/lib/storage/supabase-storage", () => ({
  loadAllEvaluations: (...args: unknown[]) => loadAllEvaluations(...args),
}));

vi.mock("../src/lib/storage/problems-storage", () => ({
  getSeenProblemIds: (...args: unknown[]) => getSeenProblemIds(...args),
  findCandidateProblems: (...args: unknown[]) => findCandidateProblems(...args),
  findAnyUnseenProblem: (...args: unknown[]) => findAnyUnseenProblem(...args),
  findAnyProblem: (...args: unknown[]) => findAnyProblem(...args),
}));

const {
  recommendProblem,
  internalTopicToCsvLabel,
  targetDifficultyForMastery,
} = await import("../src/lib/recommender");

function makeProblem(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    title: "Two Sum",
    description: "desc",
    difficulty: "Easy",
    topics: ["Array", "Hash Table"],
    url: "https://leetcode.com/problems/two-sum",
    acceptance_rate: 46.7,
    asked_by_faang: true,
    companies: ["Amazon"],
    ...overrides,
  };
}

describe("internalTopicToCsvLabel", () => {
  it("uses the generic kebab -> Title Case transform for regular topics", () => {
    expect(internalTopicToCsvLabel("two-pointers")).toBe("Two Pointers");
    expect(internalTopicToCsvLabel("dynamic-programming")).toBe("Dynamic Programming");
    expect(internalTopicToCsvLabel("binary-search")).toBe("Binary Search");
  });

  it("uses explicit overrides for irregular topics the generic transform gets wrong", () => {
    expect(internalTopicToCsvLabel("arrays")).toBe("Array");
    expect(internalTopicToCsvLabel("strings")).toBe("String");
    expect(internalTopicToCsvLabel("sorting")).toBe("Sort");
    expect(internalTopicToCsvLabel("deque")).toBe("Dequeue");
    expect(internalTopicToCsvLabel("randomized")).toBe("Random");
    expect(internalTopicToCsvLabel("divide-and-conquer")).toBe("Divide and Conquer");
    expect(internalTopicToCsvLabel("depth-first-search")).toBe("Depth-first Search");
    expect(internalTopicToCsvLabel("breadth-first-search")).toBe("Breadth-first Search");
  });

  it("every topic in the taxonomy produces some non-empty label", () => {
    for (const topic of TOPICS) {
      expect(internalTopicToCsvLabel(topic).length).toBeGreaterThan(0);
    }
  });
});

describe("targetDifficultyForMastery", () => {
  it("targets Easy below 0.4", () => {
    expect(targetDifficultyForMastery(0)).toBe("Easy");
    expect(targetDifficultyForMastery(0.39)).toBe("Easy");
  });

  it("targets Medium between 0.4 and 0.7 inclusive", () => {
    expect(targetDifficultyForMastery(0.4)).toBe("Medium");
    expect(targetDifficultyForMastery(0.7)).toBe("Medium");
  });

  it("targets Hard above 0.7", () => {
    expect(targetDifficultyForMastery(0.71)).toBe("Hard");
    expect(targetDifficultyForMastery(1)).toBe("Hard");
  });
});

describe("recommendProblem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recommends a random Easy Array/Hash Table problem for a fresh account", async () => {
    loadAllEvaluations.mockResolvedValue([]);
    getSeenProblemIds.mockResolvedValue(new Set());
    const easyProblem = makeProblem({ id: 1 });
    findCandidateProblems.mockResolvedValue([easyProblem]);

    const result = await recommendProblem("user-1");

    expect(result).toEqual(easyProblem);
    expect(findCandidateProblems).toHaveBeenCalledWith({
      topics: ["Array", "Hash Table"],
      difficulty: "Easy",
      excludeIds: new Set(),
    });
  });

  it("targets the weakest attempted topic's mapped CSV label and mastery-derived difficulty", async () => {
    // A single evaluation with one weak topic ("two-pointers", mastery 0.2 ->
    // Easy, "Two Pointers") is the whole skill profile — buildSkillProfile
    // runs for real here, only the DB layer is mocked.
    const evaluation = makeEvaluation({
      ai: {
        topics: [
          {
            topic: "two-pointers",
            relevance_weight: 0.8,
            mastery_score: 0.2,
            difficulty_weight: 0.3,
            confidence: 0.9,
            evidence: "struggled with pointer movement",
            mistakes: ["off-by-one"],
            strengths: [],
          },
        ],
      },
    });
    loadAllEvaluations.mockResolvedValue([evaluation]);
    getSeenProblemIds.mockResolvedValue(new Set([42]));
    const match = makeProblem({ id: 99, topics: ["Two Pointers"], difficulty: "Easy" });
    findCandidateProblems.mockResolvedValue([match]);

    const result = await recommendProblem("user-1");

    expect(result).toEqual(match);
    expect(findCandidateProblems).toHaveBeenCalledWith({
      topics: ["Two Pointers"],
      difficulty: "Easy",
      excludeIds: new Set([42]),
    });
  });

  it("falls back to fresh-account default, then any unseen problem, if no attempted topic has a match", async () => {
    loadAllEvaluations.mockResolvedValue([]);
    getSeenProblemIds.mockResolvedValue(new Set([1, 2]));
    findCandidateProblems.mockResolvedValue([]); // nothing matches even the fresh-account query
    const fallbackProblem = makeProblem({ id: 5 });
    findAnyUnseenProblem.mockResolvedValue([fallbackProblem]);

    const result = await recommendProblem("user-1");

    expect(result).toEqual(fallbackProblem);
    expect(findAnyUnseenProblem).toHaveBeenCalledWith(new Set([1, 2]));
  });

  it("falls back to any problem at all if literally everything has been seen", async () => {
    loadAllEvaluations.mockResolvedValue([]);
    getSeenProblemIds.mockResolvedValue(new Set([1]));
    findCandidateProblems.mockResolvedValue([]);
    findAnyUnseenProblem.mockResolvedValue([]);
    const lastResort = makeProblem({ id: 7 });
    findAnyProblem.mockResolvedValue([lastResort]);

    const result = await recommendProblem("user-1");

    expect(result).toEqual(lastResort);
  });

  it("throws a clear error if the problems table is genuinely empty", async () => {
    loadAllEvaluations.mockResolvedValue([]);
    getSeenProblemIds.mockResolvedValue(new Set());
    findCandidateProblems.mockResolvedValue([]);
    findAnyUnseenProblem.mockResolvedValue([]);
    findAnyProblem.mockResolvedValue([]);

    await expect(recommendProblem("user-1")).rejects.toThrow(/seeded/);
  });
});
