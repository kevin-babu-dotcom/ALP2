import { DEFAULT_CONFIG, type AppConfig } from "@/lib/core/schemas/config";
import { DEFAULT_MODEL_BY_PROVIDER, getAiProvider } from "@/lib/core/ai/client";

/**
 * Builds the AppConfig the evaluator needs from environment variables.
 * There is no per-user config.json in the web app — model/temperature are
 * shared server-side settings. Model defaults to the right one for whichever
 * provider AI_PROVIDER selects, unless AI_MODEL overrides it explicitly.
 */
export function getAppConfig(): AppConfig {
  const provider = getAiProvider();
  // `?? ` alone doesn't fall back on an empty string — and `AI_MODEL=` (blank)
  // in .env.local sets it to "", not undefined — which was sending model: ""
  // to Gemini and getting "400 model is not specified" back.
  const model = process.env.AI_MODEL?.trim() || DEFAULT_MODEL_BY_PROVIDER[provider];
  return {
    ...DEFAULT_CONFIG,
    model,
    temperature: Number(process.env.AI_TEMPERATURE ?? 0),
  };
}
