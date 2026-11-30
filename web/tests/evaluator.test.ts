import { describe, it, expect, vi, beforeEach } from "vitest";
import type OpenAI from "openai";
import { evaluateSubmission } from "../src/lib/core/ai/evaluator";
import { MissingApiKeyError, getApiKey } from "../src/lib/core/ai/client";
import { DEFAULT_CONFIG } from "../src/lib/core/schemas/config";
import { makeAiOutput } from "./fixtures";
import { __resetGroqRateLimiterForTests } from "../src/lib/core/ai/rate-limiter";

function jsonResponse(body: unknown) {
  return { choices: [{ message: { content: JSON.stringify(body) } }] };
}

function fakeClient(responses: unknown[]) {
  const create = vi.fn();
  responses.forEach((r) => create.mockResolvedValueOnce(jsonResponse(r)));
  return { chat: { completions: { create } } } as unknown as OpenAI;
}

describe("evaluator", () => {
  it("throws on empty code", async () => {
    await expect(
      evaluateSubmission({
        config: DEFAULT_CONFIG,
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
    const prevProvider = process.env.AI_PROVIDER;
    const prevKey = process.env.OPENAI_API_KEY;
    process.env.AI_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;
    try {
      await expect(
        evaluateSubmission({
          config: DEFAULT_CONFIG,
          submission: {
            language: "python",
            code: "def f(): pass",
            title: "Two Sum",
          },
        })
      ).rejects.toBeInstanceOf(MissingApiKeyError);
    } finally {
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevKey;
      if (prevProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = prevProvider;
    }
  });

  it("getApiKey throws MissingApiKeyError", () => {
    const prevProvider = process.env.AI_PROVIDER;
    const prevKey = process.env.OPENAI_API_KEY;
    process.env.AI_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;
    try {
      expect(() => getApiKey()).toThrow(MissingApiKeyError);
    } finally {
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevKey;
      if (prevProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = prevProvider;
    }
  });

  it("defaults to groq when AI_PROVIDER is unset, requiring GROQ_API_KEY", async () => {
    const prevProvider = process.env.AI_PROVIDER;
    const prevKey = process.env.GROQ_API_KEY;
    delete process.env.AI_PROVIDER;
    delete process.env.GROQ_API_KEY;
    try {
      await expect(
        evaluateSubmission({
          config: DEFAULT_CONFIG,
          submission: {
            language: "python",
            code: "def f(): pass",
            title: "Two Sum",
          },
        })
      ).rejects.toBeInstanceOf(MissingApiKeyError);
    } finally {
      if (prevKey === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prevKey;
      if (prevProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = prevProvider;
    }
  });

  it("builds full record from mock AI output", async () => {
    const prevProvider = process.env.AI_PROVIDER;
    process.env.AI_PROVIDER = "openai";
    let record;
    try {
      record = await evaluateSubmission({
        config: DEFAULT_CONFIG,
        submission: {
          language: "python",
          code: "def twoSum(nums, target):\n    m = {}\n    for i, n in enumerate(nums):\n        if target - n in m: return [m[target-n], i]\n        m[n] = i",
          title: "Two Sum",
          url: "https://leetcode.com/problems/two-sum/",
          description: "Find two indices that sum to target",
        },
        mockAiOutput: makeAiOutput(),
      });
    } finally {
      if (prevProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = prevProvider;
    }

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
    bad.analysis.correctness.score = 99; // out of the [0,1] range zod enforces at runtime

    await expect(
      evaluateSubmission({
        config: DEFAULT_CONFIG,
        submission: {
          language: "python",
          code: "print(1)",
          title: "X",
        },
        mockAiOutput: bad,
      })
    ).rejects.toThrow();
  });

  it("marks duplicates when countPriorFingerprints reports a prior attempt", async () => {
    const submission = {
      language: "python",
      code: "def twoSum(nums, target): pass",
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      description: "Find two numbers",
    };

    const second = await evaluateSubmission({
      config: DEFAULT_CONFIG,
      submission,
      mockAiOutput: makeAiOutput(),
      countPriorFingerprints: async () => 1,
    });

    expect(second.duplicate_analysis.possible_duplicate).toBe(true);
    expect(second.duplicate_analysis.prior_attempt_count).toBeGreaterThan(0);
    expect(second.duplicate_analysis.evidence_multiplier).toBeLessThan(1);
  });

  describe("gemini provider", () => {
    // Fresh token bucket per test — the singleton's RPM is fixed at first
    // creation from the then-current provider, and a stale one could also
    // accumulate toward its cap across tests.
    beforeEach(() => {
      __resetGroqRateLimiterForTests();
    });

    const submission = {
      language: "python",
      code: "def twoSum(nums, target):\n    pass",
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      description: "Find two numbers that add up to target",
    };

    async function withGeminiEnv<T>(fn: () => Promise<T>): Promise<T> {
      const prevProvider = process.env.AI_PROVIDER;
      const prevKey = process.env.GEMINI_API_KEY;
      process.env.AI_PROVIDER = "gemini";
      process.env.GEMINI_API_KEY = "test-key";
      try {
        return await fn();
      } finally {
        if (prevProvider === undefined) delete process.env.AI_PROVIDER;
        else process.env.AI_PROVIDER = prevProvider;
        if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = prevKey;
      }
    }

    it("uses a plain json_object completion instead of .beta...parse()", async () => {
      const client = fakeClient([makeAiOutput()]);

      const record = await withGeminiEnv(() =>
        evaluateSubmission({ config: DEFAULT_CONFIG, submission, client })
      );

      expect(record.model.provider).toBe("gemini");
      expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
      const callArgs = (client.chat.completions.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(callArgs.response_format).toEqual({ type: "json_object" });
    });

    it("clamps temperature to 1 (Gemini's OpenAI-compat layer 400s above that)", async () => {
      const client = fakeClient([makeAiOutput()]);

      await withGeminiEnv(() =>
        evaluateSubmission({
          config: { ...DEFAULT_CONFIG, temperature: 1.8 },
          submission,
          client,
        })
      );

      const callArgs = (client.chat.completions.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(callArgs.temperature).toBe(1);
    });

    it("retries with a repair prompt on a failed safeParse and succeeds", async () => {
      const bad = makeAiOutput();
      bad.analysis.correctness.score = 99; // out of the [0,1] range zod enforces at runtime
      const client = fakeClient([bad, makeAiOutput()]);

      const record = await withGeminiEnv(() =>
        evaluateSubmission({ config: DEFAULT_CONFIG, submission, client })
      );

      expect(record.model.provider).toBe("gemini");
      expect((client.chat.completions.create as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(2);
    });
  });
});
