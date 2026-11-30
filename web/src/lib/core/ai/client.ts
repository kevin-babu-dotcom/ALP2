import OpenAI from "openai";
import type { AiProvider } from "../schemas/evaluation";

const ENV_API_KEY_BY_PROVIDER: Record<AiProvider, string> = {
  openai: "OPENAI_API_KEY",
  groq: "GROQ_API_KEY",
  gemini: "GEMINI_API_KEY",
};

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

/** Model used when AI_MODEL is not set, per provider. */
export const DEFAULT_MODEL_BY_PROVIDER: Record<AiProvider, string> = {
  openai: "gpt-4o",
  groq: "llama-3.3-70b-versatile",
  gemini: "gemini-3.6-flash",
};

/** Which provider to call, from AI_PROVIDER. Groq (free tier) is the default. */
export function getAiProvider(): AiProvider {
  const raw = (process.env.AI_PROVIDER ?? "groq").trim().toLowerCase();
  if (raw !== "openai" && raw !== "groq" && raw !== "gemini") {
    throw new Error(`Invalid AI_PROVIDER "${raw}". Must be "openai", "groq", or "gemini".`);
  }
  return raw;
}

export class MissingApiKeyError extends Error {
  constructor(envVar: string) {
    super(
      `Missing ${envVar}. Set it in your environment:\n\n  export ${envVar}=...\n`
    );
    this.name = "MissingApiKeyError";
  }
}

export function getApiKey(provider: AiProvider = getAiProvider()): string {
  const envVar = ENV_API_KEY_BY_PROVIDER[provider];
  const key = process.env[envVar]?.trim();
  if (!key) {
    throw new MissingApiKeyError(envVar);
  }
  return key;
}

/**
 * Gemini's OpenAI-compat layer returns error bodies as a root-level ARRAY —
 * `[{"error": {...}}]` — instead of OpenAI's `{"error": {...}}` object. The
 * openai SDK's error parser looks for `.error` on the parsed body and finds
 * nothing on an array, so every Gemini 400/4xx surfaces as the misleading
 * "400 status code (no body)" instead of the real message. Unwrap it before
 * the SDK sees it so real errors (bad param, invalid schema, etc.) are
 * actually visible. See https://discuss.ai.google.dev/t/issue-with-openai-compatible-api-error-response-root-array-causing-misleading-no-body-errors-in-openai-node-api-library-openai/82899
 */
export async function geminiCompatFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const response = await fetch(input, init);
  if (response.ok) return response;

  const text = await response.text();
  let body = text;
  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
      body = JSON.stringify(parsed[0]);
    }
  } catch {
    // Not JSON — pass the raw text through unchanged.
  }

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

export function createOpenAIClient(apiKey?: string): OpenAI {
  const provider = getAiProvider();
  const key = apiKey ?? getApiKey(provider);
  const baseURL =
    provider === "groq" ? GROQ_BASE_URL : provider === "gemini" ? GEMINI_BASE_URL : undefined;

  return new OpenAI({
    apiKey: key,
    // Groq and Gemini both expose an OpenAI-compatible endpoint — same SDK, different base URL.
    ...(baseURL ? { baseURL } : {}),
    ...(provider === "gemini" ? { fetch: geminiCompatFetch } : {}),
  });
}
