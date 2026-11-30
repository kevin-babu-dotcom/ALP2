import { describe, it, expect } from "vitest";
import {
  evidenceFactor,
  observationContribution,
  observationEvidenceWeight,
  recencyWeight,
  weightedMasteryMean,
  effectiveQuestionCount,
  detectTrend,
  buildTrendSeries,
} from "../src/lib/core/aggregation/evidence";
import { duplicateEvidenceMultiplier } from "../src/lib/core/utils/fingerprint";

describe("evidenceFactor", () => {
  it("is 0 with no questions", () => {
    expect(evidenceFactor(0)).toBe(0);
  });

  it("approaches 1 with many questions", () => {
    expect(evidenceFactor(1, 5)).toBeLessThan(0.3);
    expect(evidenceFactor(5, 5)).toBeCloseTo(1 - Math.exp(-1), 5);
    expect(evidenceFactor(50, 5)).toBeGreaterThan(0.99);
  });

  it("prevents perfect score from one easy problem", () => {
    const rawMastery = 1.0;
    const factor = evidenceFactor(1, 5);
    const displayed = rawMastery * factor * 100;
    expect(displayed).toBeLessThan(30);
  });
});

describe("observationContribution", () => {
  it("multiplies mastery by relevance, difficulty, confidence, duplicate mult", () => {
    const c = observationContribution({
      mastery: 0.8,
      relevance: 1,
      difficulty: 0.5,
      confidence: 1,
      evidenceMultiplier: 1,
    });
    expect(c).toBeCloseTo(0.4);
  });

  it("reduces contribution for duplicates", () => {
    const full = observationContribution({
      mastery: 1,
      relevance: 1,
      difficulty: 1,
      confidence: 1,
      evidenceMultiplier: 1,
    });
    const dup = observationContribution({
      mastery: 1,
      relevance: 1,
      difficulty: 1,
      confidence: 1,
      evidenceMultiplier: duplicateEvidenceMultiplier(2),
    });
    expect(dup).toBeLessThan(full * 0.2);
  });
});

describe("recencyWeight", () => {
  it("is ~1 for recent answers", () => {
    const now = new Date("2024-06-01T00:00:00Z");
    const w = recencyWeight("2024-06-01T00:00:00Z", now, 90);
    expect(w).toBeCloseTo(1, 5);
  });

  it("decays with age", () => {
    const now = new Date("2024-06-01T00:00:00Z");
    const half = recencyWeight("2024-03-03T00:00:00Z", now, 90); // ~90 days
    expect(half).toBeCloseTo(0.5, 1);
  });
});

describe("weightedMasteryMean", () => {
  it("returns 0 for empty", () => {
    expect(weightedMasteryMean([])).toBe(0);
  });

  it("weights higher evidence more", () => {
    const m = weightedMasteryMean([
      { mastery: 1, weight: 10 },
      { mastery: 0, weight: 1 },
    ]);
    expect(m).toBeGreaterThan(0.9);
  });
});

describe("effectiveQuestionCount", () => {
  it("caps each observation at 1", () => {
    expect(effectiveQuestionCount([2, 0.5, 0.5])).toBeCloseTo(2);
  });
});

describe("detectTrend", () => {
  it("detects improving", () => {
    expect(detectTrend([0.4, 0.5, 0.6, 0.7, 0.8, 0.9])).toBe("improving");
  });

  it("detects declining", () => {
    expect(detectTrend([0.9, 0.8, 0.7, 0.6, 0.5, 0.4])).toBe("declining");
  });

  it("returns insufficient-data for short series", () => {
    expect(detectTrend([0.5, 0.6])).toBe("insufficient-data");
  });
});

describe("buildTrendSeries", () => {
  it("returns display scores", () => {
    const s = buildTrendSeries([0.5, 0.6, 0.7], 5, 100);
    expect(s).toEqual([50, 60, 70]);
  });
});

describe("observationEvidenceWeight", () => {
  it("includes all factors", () => {
    const w = observationEvidenceWeight({
      relevance: 1,
      difficulty: 1,
      confidence: 1,
      evidenceMultiplier: 0.25,
      recencyWeight: 1,
    });
    expect(w).toBeCloseTo(0.25);
  });
});
