import { describe, it, expect, afterEach, vi } from "vitest";
import {
  getAiProvider,
  getApiKey,
  MissingApiKeyError,
  DEFAULT_MODEL_BY_PROVIDER,
  geminiCompatFetch,
} from "../src/lib/core/ai/client";

const ENV_KEYS = ["AI_PROVIDER", "OPENAI_API_KEY", "GROQ_API_KEY"] as const;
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

describe("provider selection", () => {
  afterEach(restoreEnv);

  it("defaults to groq when AI_PROVIDER is unset", () => {
    snapshotEnv();
    delete process.env.AI_PROVIDER;
    expect(getAiProvider()).toBe("groq");
  });

  it("respects AI_PROVIDER=openai", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "openai";
    expect(getAiProvider()).toBe("openai");
  });

  it("is case-insensitive", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "OpenAI";
    expect(getAiProvider()).toBe("openai");
  });

  it("throws on an invalid AI_PROVIDER value", () => {
    snapshotEnv();
    process.env.AI_PROVIDER = "anthropic";
    expect(() => getAiProvider()).toThrow(/Invalid AI_PROVIDER/);
  });

  it("has a default model for each provider", () => {
    expect(DEFAULT_MODEL_BY_PROVIDER.openai).toBe("gpt-4o");
    expect(DEFAULT_MODEL_BY_PROVIDER.groq).toBe("llama-3.3-70b-versatile");
  });

  it("getApiKey reads GROQ_API_KEY for the groq provider", () => {
    snapshotEnv();
    delete process.env.GROQ_API_KEY;
    expect(() => getApiKey("groq")).toThrow(MissingApiKeyError);

    process.env.GROQ_API_KEY = "gsk_test";
    expect(getApiKey("groq")).toBe("gsk_test");
  });

  it("getApiKey reads OPENAI_API_KEY for the openai provider", () => {
    snapshotEnv();
    delete process.env.OPENAI_API_KEY;
    expect(() => getApiKey("openai")).toThrow(MissingApiKeyError);

    process.env.OPENAI_API_KEY = "sk_test";
    expect(getApiKey("openai")).toBe("sk_test");
  });
});

describe("geminiCompatFetch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("passes successful responses through unchanged", async () => {
    const okResponse = new Response(JSON.stringify({ choices: [] }), { status: 200 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okResponse));

    const result = await geminiCompatFetch("https://example.com");

    expect(result).toBe(okResponse);
    vi.unstubAllGlobals();
  });

  it("unwraps Gemini's root-array error body into an OpenAI-shaped object", async () => {
    // Real shape Gemini's OpenAI-compat layer returns on error — a root-level
    // array, which the openai SDK's error parser can't read `.error` off of.
    const geminiError = [{ error: { code: 400, message: "Request contains an invalid argument.", status: "INVALID_ARGUMENT" } }];
    const errorResponse = new Response(JSON.stringify(geminiError), {
      status: 400,
      statusText: "Bad Request",
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(errorResponse));

    const result = await geminiCompatFetch("https://example.com");

    expect(result.status).toBe(400);
    const body = await result.json();
    expect(body).toEqual(geminiError[0]);
    expect(body.error.message).toBe("Request contains an invalid argument.");
    vi.unstubAllGlobals();
  });

  it("passes non-JSON or non-array error bodies through unchanged", async () => {
    const errorResponse = new Response("plain text error", { status: 500 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(errorResponse));

    const result = await geminiCompatFetch("https://example.com");

    expect(result.status).toBe(500);
    expect(await result.text()).toBe("plain text error");
    vi.unstubAllGlobals();
  });
});
