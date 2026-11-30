import { zodResponseFormat } from "openai/helpers/zod";
import { v4 as uuidv4 } from "uuid";
import {
  AiEvaluationOutputSchema,
  type AiEvaluationOutput,
  type EvaluationRecord,
} from "../schemas/evaluation";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";
import { createOpenAIClient, getAiProvider, getApiKey } from "./client";
import { runGroqEvaluation, runJsonCall, type RunGroqEvaluationParams } from "./groq";
import {
  buildEvaluationRecord,
  computeFingerprintFromSubmission,
  type SubmissionInput,
} from "../scoring/derived";
import type { AppConfig } from "../schemas/config";
import { isValidTopic } from "../schemas/taxonomy";

export interface EvaluateOptions {
  config: AppConfig;
  submission: SubmissionInput;
  /** Inject client for tests */
  client?: ReturnType<typeof createOpenAIClient>;
  /** Skip live API — provide AI output directly (tests) */
  mockAiOutput?: AiEvaluationOutput;
  /** Injected by the caller; core has no concrete storage dependency. */
  countPriorFingerprints?: (fingerprint: string) => Promise<number>;
  /** Groq path only — problem_cache read/write, injected (no storage dep in core). */
  getCachedProblemData?: RunGroqEvaluationParams["getCachedProblemData"];
  saveProblemCache?: RunGroqEvaluationParams["saveProblemCache"];
}

export async function evaluateSubmission(
  options: EvaluateOptions
): Promise<EvaluationRecord> {
  const { config, submission } = options;

  if (!submission.code?.trim()) {
    throw new Error("Solution code is empty. Provide code via --file or paste.");
  }

  // Ensure API key exists unless mocked
  if (!options.mockAiOutput) {
    getApiKey();
  }

  const fingerprint = computeFingerprintFromSubmission(submission);
  const priorAttemptCount = await (options.countPriorFingerprints?.(fingerprint) ??
    Promise.resolve(0));
  const possibleDuplicate = priorAttemptCount > 0;

  let ai: AiEvaluationOutput;

  if (options.mockAiOutput) {
    ai = AiEvaluationOutputSchema.parse(options.mockAiOutput);
  } else if (getAiProvider() === "groq") {
    ai = await runGroqEvaluation({
      config,
      submission,
      fingerprint,
      client: options.client,
      getCachedProblemData: options.getCachedProblemData,
      saveProblemCache: options.saveProblemCache,
    });
  } else {
    ai = await callOpenAI({
      config,
      submission,
      client: options.client,
    });
  }

  // Filter invalid topics (defense in depth)
  ai = {
    ...ai,
    topics: ai.topics.filter((t) => isValidTopic(t.topic)),
  };

  if (ai.topics.length === 0) {
    throw new Error(
      "AI returned no valid topics from the taxonomy. Please retry evaluation."
    );
  }

  const id = uuidv4();
  const createdAt = new Date().toISOString();

  return buildEvaluationRecord({
    id,
    createdAt,
    ai,
    submission,
    duplicate: {
      fingerprint,
      priorAttemptCount,
      possibleDuplicate,
      similarityGroup: possibleDuplicate ? fingerprint.slice(0, 16) : null,
    },
    model: config.model,
    provider: getAiProvider(),
  });
}

async function callOpenAI(params: {
  config: AppConfig;
  submission: SubmissionInput;
  client?: ReturnType<typeof createOpenAIClient>;
}): Promise<AiEvaluationOutput> {
  const client = params.client ?? createOpenAIClient();
  const system = buildSystemPrompt();
  const user = buildUserPrompt(params.submission);

  // Gemini's OpenAI-compat layer 400s on `.beta.chat.completions.parse()`
  // (OpenAI-specific strict structured outputs) — fall back to a plain
  // json_object completion + manual Zod validation, reusing the same
  // retry-with-repair executor the Groq path uses.
  if (getAiProvider() === "gemini") {
    return runJsonCall({
      client,
      config: params.config,
      system,
      user,
      schema: AiEvaluationOutputSchema,
      callLabel: "gemini evaluation call",
    });
  }

  const completion = await client.beta.chat.completions.parse({
    model: params.config.model,
    temperature: params.config.temperature,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: zodResponseFormat(
      AiEvaluationOutputSchema,
      "leetcode_evaluation"
    ),
  });

  const parsed = completion.choices[0]?.message?.parsed;
  if (!parsed) {
    const refusal = completion.choices[0]?.message?.refusal;
    throw new Error(
      refusal
        ? `Model refused: ${refusal}`
        : "OpenAI returned empty structured output. Try again or switch models."
    );
  }

  const validated = AiEvaluationOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(
      `Invalid OpenAI response schema: ${validated.error.message}`
    );
  }

  return validated.data;
}
