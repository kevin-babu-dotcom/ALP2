import { describe, it, expect, afterEach } from "vitest";
import { getAppConfig } from "../src/lib/config/app-config";
import { DEFAULT_MODEL_BY_PROVIDER } from "../src/lib/core/ai/client";

const ENV_KEYS = ["AI_PROVIDER", "AI_MODEL", "AI_TEMPERATURE"] as const;
let saved: Record<string, string | undefined> = {};

function snapshotEnv() {
  saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
}

function restoreEnv() {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
}

describe("getAppConfig", () => {
  afterEach(restoreEnv);

  it("falls back to the provider's default model when AI_MODEL is unset", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "gemini";
    delete process.env.AI_MODEL;

    expect(getAppConfig().model).toBe(DEFAULT_MODEL_BY_PROVIDER.gemini);
  });

  it("falls back to the provider's default model when AI_MODEL is blank (not just unset)", () => {
    // `AI_MODEL=` in .env.local sets it to "", not undefined — `??` alone
    // doesn't catch that, and sending model: "" 400s on Gemini with
    // "model is not specified".
    snapshotEnv();
    process.env.AI_PROVIDER = "gemini";
    process.env.AI_MODEL = "";

    expect(getAppConfig().model).toBe(DEFAULT_MODEL_BY_PROVIDER.gemini);
  });

  it("falls back when AI_MODEL is whitespace-only", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "openai";
    process.env.AI_MODEL = "   ";

    expect(getAppConfig().model).toBe(DEFAULT_MODEL_BY_PROVIDER.openai);
  });

  it("uses AI_MODEL when explicitly set", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "groq";
    process.env.AI_MODEL = "custom-model";

    expect(getAppConfig().model).toBe("custom-model");
  });
});
