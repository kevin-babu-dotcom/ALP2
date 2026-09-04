import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evaluateSubmission } from "../src/ai/evaluator.js";
import { MissingApiKeyError, getApiKey } from "../src/ai/client.js";
import { DEFAULT_CONFIG } from "../src/schemas/config.js";
import { initStorage } from "../src/storage/config-store.js";
import { makeAiOutput } from "./fixtures.js";

describe("evaluator", () => {
  let tmpDir: string;
  let prevKey: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lcs-eval-"));
    initStorage(tmpDir);
    prevKey = process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
  });

  it("throws on empty code", async () => {
    await expect(
      evaluateSubmission({
        config: { ...DEFAULT_CONFIG, storage_directory: tmpDir },
        submission: {
          language: "python",
          code: "   ",
          title: "Two Sum",
        },
        mockAiOutput: makeAiOutput(),
      })
    ).rejects.toThrow(/empty/i);
  });

  it("requires API key when not mocked", async () => {
    delete process.env.OPENAI_API_KEY;
    await expect(
      evaluateSubmission({
        config: { ...DEFAULT_CONFIG, storage_directory: tmpDir },
        submission: {
          language: "python",
          code: "def f(): pass",
          title: "Two Sum",
        },
      })
    ).rejects.toBeInstanceOf(MissingApiKeyError);
  });

  it("getApiKey throws MissingApiKeyError", () => {
    delete process.env.OPENAI_API_KEY;
    expect(() => getApiKey()).toThrow(MissingApiKeyError);
  });

  it("builds full record from mock AI output", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const record = await evaluateSubmission({
      config: { ...DEFAULT_CONFIG, storage_directory: tmpDir },
      submission: {
        language: "python",
        code: "def twoSum(nums, target):\n    m = {}\n    for i, n in enumerate(nums):\n        if target - n in m: return [m[target-n], i]\n        m[n] = i",
        title: "Two Sum",
        url: "https://leetcode.com/problems/two-sum/",
        description: "Find two indices that sum to target",
      },
      mockAiOutput: makeAiOutput(),
    });

    expect(record.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(record.schema_version).toBe(1);
    expect(record.scoring_version).toBe(1);
    expect(record.prompt_version).toBe(1);
    expect(record.topics.length).toBeGreaterThan(0);
    expect(record.overall.derived_solution_score).toBeDefined();
    expect(record.duplicate_analysis.problem_fingerprint).toHaveLength(64);
    expect(record.model.provider).toBe("openai");
  });

  it("rejects invalid mock AI response via schema", async () => {
    const bad = makeAiOutput();
    // @ts-expect-error intentional invalid
    bad.analysis.correctness.score = 99;

    await expect(
      evaluateSubmission({
        config: { ...DEFAULT_CONFIG, storage_directory: tmpDir },
        submission: {
          language: "python",
          code: "print(1)",
          title: "X",
        },
        mockAiOutput: bad,
      })
    ).rejects.toThrow();
  });

  it("marks duplicates on second same problem", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const config = { ...DEFAULT_CONFIG, storage_directory: tmpDir };
    const submission = {
      language: "python",
      code: "def twoSum(nums, target): pass",
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      description: "Find two numbers",
    };

    const first = await evaluateSubmission({
      config,
      submission,
      mockAiOutput: makeAiOutput(),
    });

    // Persist so fingerprint index updates
    const { saveEvaluation } = await import("../src/storage/evaluations.js");
    saveEvaluation(first, tmpDir);

    const second = await evaluateSubmission({
      config,
      submission,
      mockAiOutput: makeAiOutput(),
    });

    expect(second.duplicate_analysis.possible_duplicate).toBe(true);
    expect(second.duplicate_analysis.prior_attempt_count).toBeGreaterThan(0);
    expect(second.duplicate_analysis.evidence_multiplier).toBeLessThan(1);
  });
});
