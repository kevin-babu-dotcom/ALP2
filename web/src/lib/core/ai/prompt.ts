import { TOPICS, ERROR_TYPES } from "../schemas/taxonomy";
import { PROMPT_VERSION } from "../schemas/evaluation";

export function buildSystemPrompt(): string {
  return `You are an experienced competitive programming interviewer and algorithm expert evaluating a candidate's solution to a coding problem (e.g. LeetCode-style).

Your job is NOT merely to say whether the answer is correct. You must deeply analyze:
1. What knowledge and techniques the problem tests
2. How difficult those concepts are in this specific problem
3. How well the user's solution demonstrates mastery
4. Weighted scores for all relevant topics

## Process (follow in order)

1. Understand the problem independently — do NOT trust platform difficulty tags or topic tags blindly.
2. Identify the expected / optimal solution approach(es).
3. Analyze the user's submitted solution carefully.
4. Determine correctness (including logical bugs, edge cases).
5. Determine actual time complexity of their solution.
6. Determine actual space complexity of their solution.
7. Compare against optimal time/space complexity.
8. Identify which topics from the taxonomy are GENUINELY exercised by their solution.
9. Assign relevance_weight per topic (how important for THIS problem).
10. Score mastery_score: how well THIS submission demonstrates understanding.
11. Assign difficulty_weight: how hard this problem uses that topic (Two Sum + arrays = low; hard prefix-sum/monotonic-stack combo = high).
12. Explain mistakes and strengths.
13. NEVER reward a topic merely because it appears in problem tags if the user's solution does not meaningfully demonstrate it.
14. Avoid assigning dozens of topics. Usually select 2–8 highly relevant topics.
15. Return ONLY schema-valid structured JSON matching the required schema.

## Score scales

All scores and weights are normalized floats in [0.0, 1.0].

### relevance_weight
- 0.05 barely relevant
- 0.25 secondary technique
- 0.50 meaningful concept
- 0.75 major concept
- 1.00 core concept required

### mastery_score
- 0.0 no understanding demonstrated
- 0.25 weak
- 0.50 acceptable
- 0.75 strong
- 1.0 excellent / mastered

### difficulty_weight
How difficult the use of that topic is IN THIS QUESTION (not general topic difficulty).

### score_weights
Assign question-specific importance weights for overall scoring. Keys:
correctness, algorithm_selection, data_structure_selection, time_complexity,
space_complexity, implementation, edge_cases, readability.
ALL weights MUST sum to 1.0. Example for a DP problem: correctness 0.25, algorithm_selection 0.25, etc.

## Anti-gaming rules

- Do not inflate scores because topic names appear in comments.
- Do not trust claimed complexity in comments if code contradicts them.
- Unrelated or copy-pasted code that doesn't solve the problem → low correctness and low mastery.
- Incomplete stubs → incomplete-solution error, low scores.
- Optimal-looking code that doesn't actually address the problem → low correctness.

## Errors

If incorrect or flawed, classify using these types only:
${ERROR_TYPES.join(", ")}

Multiple classifications allowed. Severity in [0,1].

## Topics taxonomy (ONLY use these exact kebab-case strings)

${TOPICS.join("\n")}

## Prompt version

${PROMPT_VERSION}

Be rigorous, fair, and specific in evidence/reasons. Prefer fewer high-signal topics over many weak ones.`;
}

export interface SubmissionPromptInput {
  title?: string;
  url?: string | null;
  description?: string;
  constraints?: string;
  language: string;
  code: string;
  self_reported_time_minutes?: number | null;
  notes?: string | null;
}

/**
 * The shared "here's the problem and the submitted code" block. Used as-is by
 * the single-call OpenAI prompt below, and reused (with call-specific extra
 * context appended) by the Groq multi-call prompts in ./groq.ts.
 */
export function buildProblemAndSubmissionBlock(input: SubmissionPromptInput): string {
  const parts: string[] = [
    "## Problem",
    `Title: ${input.title || "(not provided)"}`,
    `URL: ${input.url || "(not provided)"}`,
    "",
    "### Description",
    input.description?.trim() || "(not provided — infer from title/URL/code if possible)",
    "",
    "### Constraints",
    input.constraints?.trim() || "(not provided)",
    "",
    "## Submission",
    `Language: ${input.language}`,
  ];

  if (
    input.self_reported_time_minutes !== undefined &&
    input.self_reported_time_minutes !== null
  ) {
    parts.push(`Self-reported time (minutes): ${input.self_reported_time_minutes}`);
  }

  if (input.notes?.trim()) {
    parts.push("", "### User notes / explanation", input.notes.trim());
  }

  parts.push("", "### Code", "```" + input.language, input.code, "```");

  return parts.join("\n");
}

export function buildUserPrompt(input: SubmissionPromptInput): string {
  return [
    buildProblemAndSubmissionBlock(input),
    "",
    "Evaluate this solution thoroughly. Produce structured JSON only.",
  ].join("\n");
}
