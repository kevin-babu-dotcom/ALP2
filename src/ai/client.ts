import OpenAI from "openai";
import { ENV_API_KEY } from "../config/defaults.js";

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      `Missing ${ENV_API_KEY}. Set it in your environment:\n\n  export ${ENV_API_KEY}=sk-...\n`
    );
    this.name = "MissingApiKeyError";
  }
}

export function getApiKey(): string {
  const key = process.env[ENV_API_KEY]?.trim();
  if (!key) {
    throw new MissingApiKeyError();
  }
  return key;
}

export function createOpenAIClient(apiKey?: string): OpenAI {
  const key = apiKey ?? getApiKey();
  return new OpenAI({ apiKey: key });
}
