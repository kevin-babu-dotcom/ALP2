import type OpenAI from "openai";
import { createOpenAIClient, getAiProvider } from "./client";
import { buildProblemAndSubmissionBlock, type SubmissionPromptInput } from "./prompt";
import { TOPICS, ERROR_TYPES } from "../schemas/taxonomy";
import {
  AiEvaluationOutputSchema,
  PROMPT_VERSION,
  type AiEvaluationOutput,
} from "../schemas/evaluation";
import {
  GroqCall1Schema,
  GroqCall2Schema,
  GroqCall3Schema,
  type GroqCall1Output,
  type GroqCall2Output,
} from "../schemas/groq-calls";
import type { AppConfig } from "../schemas/config";
import type { SubmissionInput } from "../scoring/derived";
import { getGroqRateLimiter } from "./rate-limiter";

const SCORE_SCALE_RUBRIC = `All scores and weights are normalized floats in [0.0, 1.0].

relevance_weight: 0.05 barely relevant · 0.25 secondary · 0.50 meaningful · 0.75 major · 1.00 core concept
mastery_score: 0.0 no understanding · 0.25 weak · 0.50 acceptable · 0.75 strong · 1.0 excellent
difficulty_weight: how hard THIS problem's use of that topic is (not the topic's general difficulty)

Anti-gaming: don't inflate scores because topic names appear in comments; don't trust claimed
complexity if the code contradicts it; unrelated/copy-pasted/incomplete code → low correctness.`;

function jsonInstruction(shapeDescription: string): string {
  return `Respond with ONLY a single valid JSON object (no markdown fences, no commentary) matching exactly this shape:

${shapeDescription}`;
}

// ---------------------------------------------------------------------------
// Call 1: Problem & Topics
// ---------------------------------------------------------------------------

function buildCall1SystemPrompt(): string {
  return `You are an expert algorithm interviewer analyzing a coding problem (the problem itself, not yet the candidate's solution quality).

Identify:
1. The problem's title/url/difficulty and a concise summary of its description and constraints.
2. Which topics from the taxonomy below are GENUINELY exercised by solving this problem (usually 2–8; avoid dozens).
3. For each topic: relevance_weight (how central it is to this problem) and difficulty_weight (how hard this problem's use of it is).
4. Problem characteristics and difficulty dimensions (unit-interval floats).
5. An overall problem difficulty score (unit-interval float).

${SCORE_SCALE_RUBRIC}

## Topics taxonomy (ONLY use these exact kebab-case strings)
${TOPICS.join("\n")}

## Prompt version
${PROMPT_VERSION}

${jsonInstruction(`{
  "problem": { "title": string, "url": string|null, "difficulty": "easy"|"medium"|"hard"|"unknown", "description_summary": string, "constraints_summary": string[] },
  "topics": [{ "topic": string, "relevance_weight": number, "difficulty_weight": number }],
  "problem_characteristics": { "implementation_difficulty": number, "reasoning_difficulty": number, "pattern_recognition_difficulty": number, "mathematical_difficulty": number, "optimization_difficulty": number },
  "difficulty_dimensions": { "conceptual": number, "implementation": number, "optimization": number, "pattern_recognition": number, "mathematics": number, "edge_cases": number },
  "overall_problem_difficulty_score": number
}`)}`;
}

function buildCall1UserPrompt(submission: SubmissionPromptInput): string {
  return [
    buildProblemAndSubmissionBlock(submission),
    "",
    "Analyze the PROBLEM (topics/difficulty), not the solution quality yet.",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Call 2: Submission Scoring
// ---------------------------------------------------------------------------

function buildCall2SystemPrompt(): string {
  return `You MUST include ALL of the following fields for EVERY analysis dimension — do not omit any field even if you have low confidence:
  - score (0.0-1.0)
  - weight (0.0-1.0) — every dimension EXCEPT "correctness"
  - reason (string explaining the score)
  - confidence (0.0-1.0) — ONLY on "correctness" (it has confidence instead of weight, all other dimensions have weight instead of confidence)

For EVERY entry in topics_scoring[] you MUST include:
  - topic (string, exactly one of the given topics)
  - mastery_score (0.0-1.0)
  - confidence (0.0-1.0)
  - evidence (string)
  - mistakes (array of strings — return [] if none, never omit the key)
  - strengths (array of strings — return [] if none, never omit the key)

Never omit a required key, even when the value is trivial (an empty array, a 0 score, or a short reason).

## Example of a fully-populated analysis dimension and topic entry (shape reference only — illustrative values, not a real evaluation)
{
  "analysis": {
    "algorithmic_reasoning": { "score": 0.7, "weight": 0.15, "reason": "Correctly identified the two-pointer pattern but missed an opportunity to short-circuit early." }
  },
  "topics_scoring": [
    { "topic": "two-pointers", "mastery_score": 0.65, "confidence": 0.8, "evidence": "Used two indices moving inward from both ends of the array.", "mistakes": ["Did not handle the empty-array edge case"], "strengths": ["Correct pointer initialization", "O(n) single pass"] }
  ]
}

---

You are an expert algorithm interviewer scoring a candidate's SOLUTION to a problem whose topics have already been identified.

Score correctness, algorithmic reasoning, data structure selection, edge case handling, code quality,
readability, and time/space efficiency. Determine actual vs. optimal time/space complexity. Score how
well the submission demonstrates mastery of each given topic (do not add or remove topics).

${SCORE_SCALE_RUBRIC}

## Prompt version
${PROMPT_VERSION}

${jsonInstruction(`{
  "analysis": {
    "correctness": { "score": number, "confidence": number, "reason": string },
    "solution_quality": { "score": number, "weight": number, "reason": string },
    "algorithmic_reasoning": { "score": number, "weight": number, "reason": string },
    "data_structure_selection": { "score": number, "weight": number, "reason": string },
    "edge_case_handling": { "score": number, "weight": number, "reason": string },
    "code_quality": { "score": number, "weight": number, "reason": string },
    "readability": { "score": number, "weight": number, "reason": string },
    "space_efficiency": { "score": number, "weight": number, "reason": string },
    "time_efficiency": { "score": number, "weight": number, "reason": string },
    "optimality": { "score": number, "weight": number, "reason": string }
  },
  "complexity": {
    "claimed_time_complexity": string|null, "estimated_time_complexity": string, "optimal_time_complexity": string, "time_complexity_score": number,
    "claimed_space_complexity": string|null, "estimated_space_complexity": string, "optimal_space_complexity": string, "space_complexity_score": number,
    "is_time_optimal": boolean, "is_space_optimal": boolean, "complexity_reasoning": string
  },
  "topics_scoring": [{ "topic": string, "mastery_score": number, "confidence": number, "evidence": string, "mistakes": string[], "strengths": string[] }],
  "overall": { "solution_score": number, "confidence": number }
}`)}`;
}

function buildCall2UserPrompt(
  submission: SubmissionPromptInput,
  call1: GroqCall1Output
): string {
  return [
    buildProblemAndSubmissionBlock(submission),
    "",
    "## Topics identified for this problem (score mastery for exactly these, no others)",
    call1.topics.map((t) => `- ${t.topic}`).join("\n"),
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Call 3: Behavior & Feedback
// ---------------------------------------------------------------------------

function buildCall3SystemPrompt(): string {
  return `You are an expert algorithm interviewer writing behavioral notes and feedback for a candidate, given their solution's scores.

Classify behavioral signals (brute force vs. optimized, pattern recognition, over/under-engineering,
edge case awareness), assign question-specific score_weights (must sum to ~1.0 across: correctness,
algorithm_selection, data_structure_selection, time_complexity, space_complexity, implementation,
edge_cases, readability), list any errors, and write actionable feedback.

## Error types (use ONLY these)
${ERROR_TYPES.join(", ")}

## Prompt version
${PROMPT_VERSION}

${jsonInstruction(`{
  "behavioral_metrics": { "solution_is_bruteforce": boolean, "solution_uses_known_pattern": boolean, "solution_is_optimal": boolean, "unnecessary_complexity": boolean, "possible_overengineering": boolean, "underengineering": boolean, "demonstrates_pattern_recognition": boolean, "correct_data_structure_selection": boolean, "correct_algorithm_selection": boolean, "clean_implementation": boolean, "edge_case_awareness": boolean, "space_time_tradeoff_awareness": boolean },
  "score_weights": { "correctness": number, "algorithm_selection": number, "data_structure_selection": number, "time_complexity": number, "space_complexity": number, "implementation": number, "edge_cases": number, "readability": number },
  "solution_style": { "brute_force_reasoning": boolean, "optimized_reasoning": boolean, "pattern_recognition": boolean, "correct_data_structure_selection": boolean, "correct_algorithm_selection": boolean, "clean_implementation": boolean, "unnecessary_complexity": boolean, "overengineering": boolean, "underengineering": boolean, "edge_case_awareness": boolean, "space_time_tradeoff_awareness": boolean },
  "errors": [{ "type": string, "severity": number, "description": string, "topics_affected": string[] }],
  "feedback": { "summary": string, "what_was_done_well": string[], "what_could_be_improved": string[], "better_approach": string, "recommended_topics_to_practice": string[] }
}`)}`;
}

function buildCall3UserPrompt(
  submission: SubmissionPromptInput,
  call2: GroqCall2Output
): string {
  return [
    buildProblemAndSubmissionBlock(submission),
    "",
    "## Scores already determined (for context — do not re-score them)",
    `Correctness: ${call2.analysis.correctness.score}`,
    `Solution score: ${call2.overall.solution_score}`,
    `Time optimal: ${call2.complexity.is_time_optimal}, Space optimal: ${call2.complexity.is_space_optimal}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Call execution — retry-with-repair (Step 1E) + shared rate limit (Step 1F).
// ---------------------------------------------------------------------------

/** 1 initial attempt + 2 retries, per Step 1E. */
const MAX_ATTEMPTS = 3;

/**
 * Exported so the Gemini path in evaluator.ts can reuse the same
 * retry-with-repair + rate-limited call executor for its single big-schema
 * call — Gemini's OpenAI-compat layer doesn't support `.beta...parse()`
 * either, same as Groq.
 */
export async function runJsonCall<T>(params: {
  client: OpenAI;
  config: AppConfig;
  system: string;
  user: string;
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { message: string } } };
  callLabel: string;
}): Promise<T> {
  let userPrompt = params.user;

  // Gemini's OpenAI-compat layer only accepts temperature in [0, 1] and
  // 400s (with no body) above that — AppConfig allows up to 2 for
  // OpenAI/Groq, so clamp only on the Gemini path.
  const temperature =
    getAiProvider() === "gemini"
      ? Math.min(params.config.temperature, 1)
      : params.config.temperature;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await getGroqRateLimiter().acquire();

    const completion = await params.client.chat.completions.create({
      model: params.config.model,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      console.log(`[llm] ${params.callLabel}: attempt ${attempt}/${MAX_ATTEMPTS} returned no content`);
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(`Groq ${params.callLabel} returned no content after ${MAX_ATTEMPTS} attempts.`);
      }
      continue;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      console.log(
        `[llm] ${params.callLabel}: attempt ${attempt}/${MAX_ATTEMPTS} was not valid JSON, retrying`
      );
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(`Groq ${params.callLabel} did not return valid JSON after ${MAX_ATTEMPTS} attempts.`);
      }
      userPrompt = `${params.user}\n\nYour previous response was not valid JSON. Respond with ONLY a single valid JSON object, no markdown fences, no commentary.`;
      continue;
    }

    const validated = params.schema.safeParse(parsedJson);
    if (!validated.success) {
      const zodMessage = validated.error?.message ?? "unknown validation error";
      console.log(
        `[llm] ${params.callLabel}: attempt ${attempt}/${MAX_ATTEMPTS} failed schema validation, retrying with repair prompt`
      );
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(
          `Groq ${params.callLabel} failed validation after ${MAX_ATTEMPTS} attempts: ${zodMessage}`
        );
      }
      userPrompt = `${params.user}\n\nYour previous response failed schema validation with this error:\n${zodMessage}\n\nFix the response and return ONLY a corrected JSON object matching the required shape.`;
      continue;
    }

    console.log(`[llm] ${params.callLabel}: attempt ${attempt}/${MAX_ATTEMPTS} succeeded`);
    return validated.data as T;
  }

  // Unreachable — the loop always returns or throws by MAX_ATTEMPTS.
  throw new Error(`Groq ${params.callLabel} failed after ${MAX_ATTEMPTS} attempts.`);
}

/** Merge Call 1's topic weights with Call 2's per-topic scoring into full TopicScore[]. */
function mergeTopics(
  call1Topics: GroqCall1Output["topics"],
  call2Scoring: GroqCall2Output["topics_scoring"]
): AiEvaluationOutput["topics"] {
  const scoringByTopic = new Map(call2Scoring.map((t) => [t.topic, t]));

  return call1Topics
    .map((t1) => {
      const scored = scoringByTopic.get(t1.topic);
      if (!scored) return null;
      return {
        topic: t1.topic,
        relevance_weight: t1.relevance_weight,
        difficulty_weight: t1.difficulty_weight,
        mastery_score: scored.mastery_score,
        confidence: scored.confidence,
        evidence: scored.evidence,
        mistakes: scored.mistakes,
        strengths: scored.strengths,
      };
    })
    .filter((t): t is AiEvaluationOutput["topics"][number] => t !== null);
}

export interface RunGroqEvaluationParams {
  config: AppConfig;
  submission: SubmissionInput;
  fingerprint: string;
  client?: OpenAI;
  /** Cache lookup/write for Call 1's problem-level output; injected by the caller (no storage dep in core). */
  getCachedProblemData?: (fingerprint: string) => Promise<GroqCall1Output | null>;
  saveProblemCache?: (fingerprint: string, data: GroqCall1Output) => Promise<void>;
}

/**
 * The Groq path: 3 smaller calls instead of one big structured-output call
 * (Groq doesn't support OpenAI's strict zodResponseFormat), with Call 1
 * skippable via the problem_cache when another user already solved this
 * problem (Steps 1C + 1D). Each call retries with a repair prompt on bad
 * JSON/schema failures and is rate-limited against the shared Groq bucket
 * (Steps 1E + 1F).
 */
export async function runGroqEvaluation(
  params: RunGroqEvaluationParams
): Promise<AiEvaluationOutput> {
  const client = params.client ?? createOpenAIClient();
  const { config, submission, fingerprint } = params;

  const cached = await params.getCachedProblemData?.(fingerprint);
  let call1: GroqCall1Output;

  if (cached) {
    console.log(`[groq] Call 1/3 (Problem & Topics): cache hit for fingerprint ${fingerprint.slice(0, 12)}…`);
    call1 = cached;
  } else {
    console.log(`[groq] Call 1/3 (Problem & Topics): cache miss for fingerprint ${fingerprint.slice(0, 12)}…, calling model`);
    call1 = await runJsonCall({
      client,
      config,
      system: buildCall1SystemPrompt(),
      user: buildCall1UserPrompt(submission),
      schema: GroqCall1Schema,
      callLabel: "call 1/3 (Problem & Topics)",
    });
    await params.saveProblemCache?.(fingerprint, call1);
  }

  console.log("[groq] Call 2/3 (Submission Scoring): calling model");
  const call2 = await runJsonCall({
    client,
    config,
    system: buildCall2SystemPrompt(),
    user: buildCall2UserPrompt(submission, call1),
    schema: GroqCall2Schema,
    callLabel: "call 2/3 (Submission Scoring)",
  });

  console.log("[groq] Call 3/3 (Behavior & Feedback): calling model");
  const call3 = await runJsonCall({
    client,
    config,
    system: buildCall3SystemPrompt(),
    user: buildCall3UserPrompt(submission, call2),
    schema: GroqCall3Schema,
    callLabel: "call 3/3 (Behavior & Feedback)",
  });

  const assembled: AiEvaluationOutput = {
    problem: call1.problem,
    analysis: call2.analysis,
    complexity: call2.complexity,
    topics: mergeTopics(call1.topics, call2.topics_scoring),
    problem_characteristics: call1.problem_characteristics,
    difficulty_dimensions: call1.difficulty_dimensions,
    behavioral_metrics: call3.behavioral_metrics,
    score_weights: call3.score_weights,
    solution_style: call3.solution_style,
    errors: call3.errors,
    overall: {
      problem_difficulty_score: call1.overall_problem_difficulty_score,
      solution_score: call2.overall.solution_score,
      // Never read downstream — buildEvaluationRecord computes its own
      // weighted_score locally. Filled in only to satisfy the shared schema.
      weighted_score: call2.overall.solution_score,
      confidence: call2.overall.confidence,
    },
    feedback: call3.feedback,
  };

  const validated = AiEvaluationOutputSchema.safeParse(assembled);
  if (!validated.success) {
    throw new Error(
      `Groq call assembly failed schema validation: ${validated.error.message}`
    );
  }

  return validated.data;
}
