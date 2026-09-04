/**
 * End-to-end lifecycle test: simulates a real user session across 20+ questions.
 *
 *   npm run test:lifecycle              # mock AI (~1s, free) — USE THIS
 *   npm run test:lifecycle:openai       # live OpenAI (~5–15+ min, costs credits)
 */
import { describe, it, expect } from "vitest";
import { aiMode, runLifecycle } from "./lifecycle-runner.js";
import { LIFECYCLE_QUESTIONS } from "../fixtures/lifecycle/questions.js";
import { AiEvaluationOutputSchema } from "../../src/schemas/evaluation.js";

const mode = aiMode();

/** Mock is near-instant; live OpenAI needs ~21 sequential API calls. */
const LIFECYCLE_TIMEOUT_MS = mode === "openai" ? 1_200_000 : 60_000;

describe("lifecycle fixtures", () => {
  it("has at least 15 questions", () => {
    expect(LIFECYCLE_QUESTIONS.length).toBeGreaterThanOrEqual(15);
  });

  it("has 20 questions covering varied difficulties", () => {
    expect(LIFECYCLE_QUESTIONS.length).toBe(20);
    const diffs = new Set(LIFECYCLE_QUESTIONS.map((q) => q.difficulty));
    expect(diffs.has("easy")).toBe(true);
    expect(diffs.has("medium")).toBe(true);
    expect(diffs.has("hard")).toBe(true);
  });

  it("every fixture AI evaluation is schema-valid", () => {
    for (const q of LIFECYCLE_QUESTIONS) {
      const parsed = AiEvaluationOutputSchema.safeParse(q.ai);
      if (!parsed.success) {
        throw new Error(
          `Invalid AI fixture for ${q.title}: ${parsed.error.message}`
        );
      }
    }
  });

  it("includes varied solution quality profiles", () => {
    const qualities = new Set(LIFECYCLE_QUESTIONS.map((q) => q.quality));
    expect(qualities.has("excellent")).toBe(true);
    expect(qualities.has("bruteforce")).toBe(true);
    expect(qualities.has("buggy")).toBe(true);
    expect(qualities.has("incorrect")).toBe(true);
  });
});

describe("leetcode-score full lifecycle", () => {
  it(
    `runs complete user session [${mode}]`,
    async () => {
      if (mode === "openai") {
        console.log(
          "\n⚠ LIVE OPENAI MODE: ~21 API calls. Expect 5–15+ minutes and billable usage.\n" +
            "   For a fast free run:  npm run test:lifecycle\n"
        );
      }

      const result = await runLifecycle();
      if (!result.passed) {
        const e = result.error;
        const detail = [
          e?.message ?? "Lifecycle failed",
          e?.stage ? `stage=${e.stage}` : null,
          e?.questionNumber != null
            ? `question=${e.questionNumber}${e.total != null ? `/${e.total}` : ""}`
            : null,
          e?.problem ? `problem=${e.problem}` : null,
          e?.expected !== undefined
            ? `expected=${JSON.stringify(e.expected)}`
            : null,
          e?.actual !== undefined ? `actual=${JSON.stringify(e.actual)}` : null,
          e?.evaluationId ? `evaluationId=${e.evaluationId}` : null,
          mode === "openai"
            ? "hint: live OpenAI is slow/non-deterministic; prefer npm run test:lifecycle (mock)"
            : "hint: expected LCS_AI_MODE=mock",
        ]
          .filter(Boolean)
          .join(" | ");
        expect.fail(detail);
      }
      expect(result.passed).toBe(true);
      expect(result.evaluations).toBe(21); // 20 + 1 duplicate
      expect(result.unique).toBe(20);
      expect(result.overall).toBeGreaterThan(0);
      expect(result.overall).toBeLessThanOrEqual(100);
    },
    LIFECYCLE_TIMEOUT_MS
  );
});
