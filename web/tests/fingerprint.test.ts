import { describe, it, expect } from "vitest";
import {
  problemFingerprint,
  extractLeetCodeSlug,
  normalizeProblemText,
  textSimilarity,
  duplicateEvidenceMultiplier,
} from "../src/lib/core/utils/fingerprint";
import {
  normalizeComplexity,
  complexityMatches,
} from "../src/lib/core/utils/complexity";

describe("fingerprint", () => {
  it("extracts leetcode slug", () => {
    expect(
      extractLeetCodeSlug("https://leetcode.com/problems/two-sum/")
    ).toBe("two-sum");
    expect(
      extractLeetCodeSlug("https://leetcode.com/problems/two-sum/description/")
    ).toBe("two-sum");
  });

  it("is stable for same problem", () => {
    const a = problemFingerprint({
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      description: "Given an array of integers nums and a target...",
    });
    const b = problemFingerprint({
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      description: "Given an array of integers nums and a target...",
    });
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it("differs for different problems", () => {
    const a = problemFingerprint({ title: "Two Sum", description: "sum two numbers" });
    const b = problemFingerprint({ title: "Three Sum", description: "sum three numbers" });
    expect(a).not.toBe(b);
  });

  it("normalizes case and punctuation", () => {
    const a = normalizeProblemText({ title: "Two-Sum!" });
    const b = normalizeProblemText({ title: "two sum" });
    expect(a).toBe(b);
  });
});

describe("textSimilarity", () => {
  it("is high for similar text", () => {
    const s = textSimilarity(
      "find two indices that sum to target value",
      "find two indices summing to the target value"
    );
    expect(s).toBeGreaterThan(0.5);
  });

  it("is low for unrelated text", () => {
    const s = textSimilarity("binary tree traversal", "maximum flow network");
    expect(s).toBeLessThan(0.3);
  });
});

describe("duplicateEvidenceMultiplier", () => {
  it("returns 1 for first attempt", () => {
    expect(duplicateEvidenceMultiplier(0)).toBe(1);
  });
  it("returns 0.25 for second", () => {
    expect(duplicateEvidenceMultiplier(1)).toBe(0.25);
  });
  it("returns 0.1 for more", () => {
    expect(duplicateEvidenceMultiplier(5)).toBe(0.1);
  });
});

describe("normalizeComplexity", () => {
  it("normalizes spacing and case", () => {
    expect(normalizeComplexity("O( n log n )")).toBe("o(nlogn)");
    expect(normalizeComplexity("O(N^2)")).toBe("o(n^2)");
  });
  it("handles null", () => {
    expect(normalizeComplexity(null)).toBeNull();
  });
  it("matches equivalent forms", () => {
    expect(complexityMatches("O(n)", ["O(N)", "O(n)"])).toBe(true);
    expect(complexityMatches("O(n²)", ["O(n^2)"])).toBe(true);
  });
});
