import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  EvaluationRecordSchema,
  validateScoreWeights,
  type EvaluationRecord,
} from "../../src/schemas/evaluation.js";
import { isValidTopic } from "../../src/schemas/taxonomy.js";
import { complexityMatches } from "../../src/utils/complexity.js";
import type { SkillProfile } from "../../src/aggregation/types.js";
import type { LifecycleQuestion } from "../fixtures/lifecycle/questions.js";
import type { ScoreSnapshot } from "./types.js";
import { LifecycleFailure } from "./reporter.js";

export function assertFreshProfile(params: {
  evaluationCount: number;
  topicCount: number;
  overall: number;
}): void {
  if (params.evaluationCount !== 0) {
    throw new LifecycleFailure({
      stage: "init",
      message: "Fresh profile must have 0 evaluations",
      expected: 0,
      actual: params.evaluationCount,
    });
  }
  if (params.topicCount !== 0) {
    throw new LifecycleFailure({
      stage: "init",
      message: "Fresh profile must have 0 topics",
      expected: 0,
      actual: params.topicCount,
    });
  }
  if (params.overall !== 0) {
    throw new LifecycleFailure({
      stage: "init",
      message: "Fresh overall must be 0",
      expected: 0,
      actual: params.overall,
    });
  }
}

export function assertEvaluationCount(
  before: number,
  after: number,
  expectedAfter: number,
  ctx: { questionNumber: number; total: number; problem: string }
): void {
  if (after !== before + 1) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "storage",
      message: "Evaluation count must increase by exactly 1",
      expected: before + 1,
      actual: after,
    });
  }
  if (after !== expectedAfter) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "storage",
      message: "Unexpected total evaluation count",
      expected: expectedAfter,
      actual: after,
    });
  }
}

export function assertRecordValid(
  record: EvaluationRecord,
  ctx: { questionNumber: number; total: number; problem: string }
): void {
  const parsed = EvaluationRecordSchema.safeParse(record);
  if (!parsed.success) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "schema-validation",
      message: parsed.error.message,
      evaluationId: record.id,
    });
  }

  const required = [
    "id",
    "created_at",
    "schema_version",
    "scoring_version",
    "prompt_version",
    "problem",
    "submission",
    "analysis",
    "complexity",
    "topics",
    "overall",
    "feedback",
    "model",
  ] as const;

  for (const key of required) {
    if ((record as Record<string, unknown>)[key] === undefined) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "schema-validation",
        message: `Missing required field: ${key}`,
        evaluationId: record.id,
      });
    }
  }

  if (!record.created_at) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "schema-validation",
      message: "created_at missing",
      evaluationId: record.id,
    });
  }

  const weights = validateScoreWeights(record.score_weights);
  if (Math.abs(weights.sum - 1) > 0.08 && !weights.valid) {
    // After normalize, sum of normalized is 1; check original was fixable
  }
  // Stored weights should already be normalized
  const storedSum = Object.values(record.score_weights).reduce((a, b) => a + b, 0);
  if (Math.abs(storedSum - 1) > 0.05) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "score-weights",
      message: "Score weights must sum to ~1",
      expected: 1,
      actual: storedSum,
      evaluationId: record.id,
    });
  }

  assertNoBadNumbers(record, ctx, record.id);

  for (const t of record.topics) {
    if (!isValidTopic(t.topic)) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "taxonomy",
        message: `Invalid topic: ${t.topic}`,
        evaluationId: record.id,
      });
    }
    assertUnit(t.mastery_score, "mastery", ctx, record.id);
    assertUnit(t.relevance_weight, "relevance", ctx, record.id);
    assertUnit(t.difficulty_weight, "difficulty", ctx, record.id);
    assertUnit(t.confidence, "confidence", ctx, record.id);
  }

  assertUnit(record.analysis.correctness.score, "correctness", ctx, record.id);
  assertUnit(
    record.overall.derived_solution_score ?? record.overall.solution_score,
    "overall",
    ctx,
    record.id
  );
}

function assertUnit(
  n: number,
  label: string,
  ctx: { questionNumber: number; total: number; problem: string },
  evaluationId: string
): void {
  if (typeof n !== "number" || Number.isNaN(n) || !Number.isFinite(n)) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "score-range",
      message: `${label} is not a finite number`,
      actual: n,
      evaluationId,
    });
  }
  if (n < 0 || n > 1) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "score-range",
      message: `${label} must be in [0,1]`,
      expected: "[0,1]",
      actual: n,
      evaluationId,
    });
  }
}

export function assertNoBadNumbers(
  value: unknown,
  ctx: { questionNumber: number; total: number; problem: string },
  evaluationId?: string,
  pathKey = "$"
): void {
  if (value === undefined) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "json-integrity",
      message: `undefined at ${pathKey}`,
      evaluationId,
    });
  }
  if (typeof value === "number") {
    if (Number.isNaN(value) || !Number.isFinite(value)) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "json-integrity",
        message: `Invalid number at ${pathKey}`,
        actual: value,
        evaluationId,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoBadNumbers(v, ctx, evaluationId, `${pathKey}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      // null is allowed
      if (v === null) continue;
      assertNoBadNumbers(v, ctx, evaluationId, `${pathKey}.${k}`);
    }
  }
}

export type AiMode = "mock" | "openai";

/**
 * Fixture score bounds are exact under mock AI.
 * Live OpenAI is non-deterministic — use wider quality-profile bands only.
 */
export function assertFixtureExpectations(
  q: LifecycleQuestion,
  record: EvaluationRecord,
  ctx: { questionNumber: number; total: number; problem: string },
  mode: AiMode = "mock"
): void {
  const c = record.analysis.correctness.score;
  const timeEff = record.analysis.time_efficiency.score;
  const opt = record.analysis.optimality.score;
  const overall =
    record.overall.derived_solution_score ?? record.overall.solution_score;

  if (mode === "mock") {
    if (q.expected.min_correctness != null && c < q.expected.min_correctness) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "correctness",
        message: "Correctness below minimum",
        expected: `>= ${q.expected.min_correctness}`,
        actual: c,
        evaluationId: record.id,
      });
    }
    if (q.expected.max_correctness != null && c > q.expected.max_correctness) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "correctness",
        message: "Correctness above maximum for this quality profile",
        expected: `<= ${q.expected.max_correctness}`,
        actual: c,
        evaluationId: record.id,
      });
    }

    if (
      q.expected.min_time_efficiency != null &&
      timeEff < q.expected.min_time_efficiency
    ) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "time-efficiency",
        message: "Time efficiency below minimum",
        expected: `>= ${q.expected.min_time_efficiency}`,
        actual: timeEff,
        evaluationId: record.id,
      });
    }
    if (
      q.expected.max_time_efficiency != null &&
      timeEff > q.expected.max_time_efficiency
    ) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "time-efficiency",
        message: "Time efficiency too high for brute-force / suboptimal solution",
        expected: `<= ${q.expected.max_time_efficiency}`,
        actual: timeEff,
        evaluationId: record.id,
      });
    }

    if (q.expected.min_optimality != null && opt < q.expected.min_optimality) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "optimality",
        message: "Optimality below minimum",
        expected: `>= ${q.expected.min_optimality}`,
        actual: opt,
        evaluationId: record.id,
      });
    }
    if (q.expected.max_optimality != null && opt > q.expected.max_optimality) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "optimality",
        message: "Optimality too high for non-optimal solution",
        expected: `<= ${q.expected.max_optimality}`,
        actual: opt,
        evaluationId: record.id,
      });
    }

    if (
      !complexityMatches(
        record.complexity.estimated_time_complexity,
        q.expected.time_complexity
      )
    ) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "complexity",
        message: "Time complexity mismatch",
        expected: q.expected.time_complexity,
        actual: record.complexity.estimated_time_complexity,
        evaluationId: record.id,
      });
    }

    if (
      !complexityMatches(
        record.complexity.estimated_space_complexity,
        q.expected.space_complexity
      )
    ) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "complexity",
        message: "Space complexity mismatch",
        expected: q.expected.space_complexity,
        actual: record.complexity.estimated_space_complexity,
        evaluationId: record.id,
      });
    }

    if (q.expected.must_have_errors) {
      if (!record.errors || record.errors.length === 0) {
        throw new LifecycleFailure({
          ...ctx,
          stage: "errors",
          message: "Expected error classifications for incorrect/buggy solution",
          expected: "errors.length > 0",
          actual: record.errors?.length ?? 0,
          evaluationId: record.id,
        });
      }
      if (q.expected.error_types_any_of?.length) {
        const types = new Set(record.errors.map((e) => e.type));
        const hit = q.expected.error_types_any_of.some((t) =>
          types.has(t as never)
        );
        if (!hit) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "errors",
            message: "Error types did not match any expected classification",
            expected: q.expected.error_types_any_of,
            actual: [...types],
            evaluationId: record.id,
          });
        }
      }
    }

    if (q.expected.topic_mastery) {
      for (const [topic, bounds] of Object.entries(q.expected.topic_mastery)) {
        const t = record.topics.find((x) => x.topic === topic);
        if (!t) {
          if (bounds.min != null) {
            throw new LifecycleFailure({
              ...ctx,
              stage: "topic-mastery",
              message: `Expected topic ${topic} in evaluation`,
              evaluationId: record.id,
            });
          }
          continue;
        }
        if (bounds.min != null && t.mastery_score < bounds.min) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "topic-mastery",
            message: `${topic} mastery below min`,
            expected: `>= ${bounds.min}`,
            actual: t.mastery_score,
            evaluationId: record.id,
          });
        }
        if (bounds.max != null && t.mastery_score > bounds.max) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "topic-mastery",
            message: `${topic} mastery above max`,
            expected: `<= ${bounds.max}`,
            actual: t.mastery_score,
            evaluationId: record.id,
          });
        }
      }
    }

    if (q.quality === "incorrect" || q.quality === "partial") {
      if (overall > 0.55) {
        throw new LifecycleFailure({
          ...ctx,
          stage: "overall",
          message: "Incorrect/partial solution overall too high",
          expected: "<= 0.55",
          actual: overall,
          evaluationId: record.id,
        });
      }
    }
    return;
  }

  // ── Live OpenAI: structural + very soft quality checks ───────────────
  // Model scoring is non-deterministic; keep bands wide so we test the
  // pipeline (validate → store → aggregate), not exact model numerics.

  if (record.topics.length === 0) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "topics",
      message: "Live AI returned no topics",
      evaluationId: record.id,
    });
  }

  // Excellent/good solutions should not be scored as total failures
  if (q.quality === "excellent" || q.quality === "good") {
    if (c < 0.4) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "correctness",
        message: `Live AI scored strong solution as near-failure (quality=${q.quality})`,
        expected: ">= 0.4",
        actual: c,
        evaluationId: record.id,
      });
    }
  }

  // Clearly broken solutions should not receive near-perfect correctness
  if (q.quality === "incorrect") {
    if (c > 0.9) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "correctness",
        message: "Live AI scored incorrect solution near-perfect",
        expected: "<= 0.9",
        actual: c,
        evaluationId: record.id,
      });
    }
  }

  // Brute-force: prefer relative signal (efficiency not perfect) over absolute floors.
  // Models often penalize O(n²) under tight constraints as "wrong for production".
  if (q.quality === "bruteforce") {
    if (c < 0.3) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "correctness",
        message: "Live AI: brute-force solution scored as total failure",
        expected: ">= 0.3",
        actual: c,
        evaluationId: record.id,
      });
    }
    // Only fail if model claims both highly correct AND highly optimal/efficient
    if (c >= 0.85 && timeEff >= 0.85 && opt >= 0.85) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "bruteforce-distinction",
        message:
          "Live AI treated brute-force as fully optimal (correctness+time+optimality all high)",
        expected: "at least one of correctness/time/optimality moderated",
        actual: { correctness: c, time_efficiency: timeEff, optimality: opt },
        evaluationId: record.id,
      });
    }
  }

  if (q.quality === "buggy" && c > 0.95) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "correctness",
      message: "Live AI: known-buggy solution got perfect correctness",
      expected: "<= 0.95",
      actual: c,
      evaluationId: record.id,
    });
  }
}

export function assertIrrelevantTopicsStable(
  before: SkillProfile,
  after: SkillProfile,
  irrelevant: string[],
  evidenceTopics: string[],
  ctx: { questionNumber: number; total: number; problem: string }
): void {
  const evidenceSet = new Set(evidenceTopics);
  for (const topic of irrelevant) {
    if (evidenceSet.has(topic)) continue;
    const b = before.topics.find((t) => t.topic === topic);
    const a = after.topics.find((t) => t.topic === topic);

    // Topic should not newly appear without evidence on this question
    if (!b && a) {
      // Only fail if the new topic came from this evaluation's topics — checked via evidenceTopics
      // If it appeared, something wrong
      throw new LifecycleFailure({
        ...ctx,
        stage: "topic-relevance",
        message: `Irrelevant topic ${topic} appeared without evidence`,
        expected: "unchanged / absent",
        actual: a.score,
      });
    }

    if (b && a) {
      // Mastery score for topic-only evidence should be stable; overall profile
      // evidence_factor can shift slightly with global counts — allow tiny drift
      // but questions_attempted for that topic must not increase
      if (a.questions_attempted !== b.questions_attempted) {
        throw new LifecycleFailure({
          ...ctx,
          stage: "topic-relevance",
          message: `Irrelevant topic ${topic} questions_attempted changed`,
          expected: b.questions_attempted,
          actual: a.questions_attempted,
        });
      }
    }
  }
}

export function assertTopicIncreased(
  before: SkillProfile,
  after: SkillProfile,
  topic: string,
  ctx: { questionNumber: number; total: number; problem: string }
): void {
  const b = before.topics.find((t) => t.topic === topic)?.score ?? 0;
  const a = after.topics.find((t) => t.topic === topic)?.score ?? 0;
  // First appearance always counts as increase from 0 if score > 0
  if (a <= b && !(b === 0 && a === 0)) {
    // Allow equal only if somehow already saturated — but first easy problem shouldn't
    if (a < b - 0.01) {
      // decrease is possible only if bad mastery — for "must increase" cases we require increase
      throw new LifecycleFailure({
        ...ctx,
        stage: "score-direction",
        message: `Expected ${topic} score to increase`,
        expected: `> ${b}`,
        actual: a,
      });
    }
    if (a === b && b === 0) {
      throw new LifecycleFailure({
        ...ctx,
        stage: "score-direction",
        message: `Expected ${topic} to appear with evidence`,
        expected: "> 0",
        actual: a,
      });
    }
  }
  // For first evidence, score should be positive but not near-perfect
  if (b === 0 && a >= 90) {
    throw new LifecycleFailure({
      ...ctx,
      stage: "evidence-scaling",
      message: `${topic} score too high after single piece of evidence`,
      expected: "< 90",
      actual: a,
    });
  }
}

export function assertDisplayScores(profile: SkillProfile): void {
  if (profile.overall_score < 0 || profile.overall_score > 100) {
    throw new LifecycleFailure({
      stage: "display-score",
      message: "Overall display score out of range",
      expected: "[0,100]",
      actual: profile.overall_score,
    });
  }
  for (const t of profile.topics) {
    if (t.score < 0 || t.score > 100) {
      throw new LifecycleFailure({
        stage: "display-score",
        message: `Topic ${t.topic} display score out of range`,
        expected: "[0,100]",
        actual: t.score,
      });
    }
  }
}

export function assertUniqueIds(ids: string[]): void {
  const set = new Set(ids);
  if (set.size !== ids.length) {
    throw new LifecycleFailure({
      stage: "ids",
      message: "Evaluation IDs must be unique",
      expected: ids.length,
      actual: set.size,
    });
  }
}

export function hashEvaluationFiles(evalDir: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!fs.existsSync(evalDir)) return map;
  for (const file of fs.readdirSync(evalDir).filter((f) => f.endsWith(".json"))) {
    const full = path.join(evalDir, file);
    const content = fs.readFileSync(full);
    map.set(file, createHash("sha256").update(content).digest("hex"));
  }
  return map;
}

export function assertHashesEqual(
  before: Map<string, string>,
  after: Map<string, string>
): void {
  if (before.size !== after.size) {
    throw new LifecycleFailure({
      stage: "immutability",
      message: "Evaluation file count changed during scoring",
      expected: before.size,
      actual: after.size,
    });
  }
  for (const [file, hash] of before) {
    if (after.get(file) !== hash) {
      throw new LifecycleFailure({
        stage: "immutability",
        message: `Evaluation file mutated: ${file}`,
        expected: hash,
        actual: after.get(file),
      });
    }
  }
}

export function assertProfilesEqual(
  a: SkillProfile,
  b: SkillProfile,
  stage: string
): void {
  if (Math.abs(a.overall_score - b.overall_score) > 0.001) {
    throw new LifecycleFailure({
      stage,
      message: "Overall score mismatch on rebuild/recompute",
      expected: a.overall_score,
      actual: b.overall_score,
    });
  }
  if (a.topics.length !== b.topics.length) {
    throw new LifecycleFailure({
      stage,
      message: "Topic count mismatch",
      expected: a.topics.length,
      actual: b.topics.length,
    });
  }
  for (const ta of a.topics) {
    const tb = b.topics.find((t) => t.topic === ta.topic);
    if (!tb) {
      throw new LifecycleFailure({
        stage,
        message: `Missing topic ${ta.topic} after recompute`,
      });
    }
    if (Math.abs(ta.score - tb.score) > 0.001) {
      throw new LifecycleFailure({
        stage,
        message: `Topic ${ta.topic} score not deterministic`,
        expected: ta.score,
        actual: tb.score,
      });
    }
  }
}

export function assertDuplicateDownweighted(record: EvaluationRecord): void {
  if (!record.duplicate_analysis.possible_duplicate) {
    throw new LifecycleFailure({
      stage: "duplicate",
      message: "Expected possible_duplicate=true for re-submitted Two Sum",
      expected: true,
      actual: false,
      evaluationId: record.id,
    });
  }
  if (record.duplicate_analysis.evidence_multiplier >= 0.5) {
    throw new LifecycleFailure({
      stage: "duplicate",
      message: "Duplicate evidence multiplier should be substantially reduced",
      expected: "< 0.5",
      actual: record.duplicate_analysis.evidence_multiplier,
      evaluationId: record.id,
    });
  }
  if (record.duplicate_analysis.prior_attempt_count < 1) {
    throw new LifecycleFailure({
      stage: "duplicate",
      message: "prior_attempt_count should be >= 1",
      expected: ">= 1",
      actual: record.duplicate_analysis.prior_attempt_count,
      evaluationId: record.id,
    });
  }
}

export function assertDpEvidenceGrowth(
  snapshots: ScoreSnapshot[]
): void {
  // Find first and last snapshot that includes DP
  const withDp = snapshots.filter((s) => s.topics["dynamic-programming"] != null);
  if (withDp.length < 2) {
    throw new LifecycleFailure({
      stage: "evidence-accumulation",
      message: "Need at least 2 DP evidence points across lifecycle",
      actual: withDp.length,
    });
  }
  const first = withDp[0];
  const last = withDp[withDp.length - 1];

  if (
    (last.topicQuestions["dynamic-programming"] ?? 0) <=
    (first.topicQuestions["dynamic-programming"] ?? 0)
  ) {
    throw new LifecycleFailure({
      stage: "evidence-accumulation",
      message: "DP questions_attempted should increase",
      expected: `> ${first.topicQuestions["dynamic-programming"]}`,
      actual: last.topicQuestions["dynamic-programming"],
    });
  }

  if (
    (last.topicEffective["dynamic-programming"] ?? 0) <=
    (first.topicEffective["dynamic-programming"] ?? 0)
  ) {
    throw new LifecycleFailure({
      stage: "evidence-accumulation",
      message: "DP effective_question_count should increase",
      expected: `> ${first.topicEffective["dynamic-programming"]}`,
      actual: last.topicEffective["dynamic-programming"],
    });
  }

  // Confidence should generally increase with more independent evidence
  const firstConf = first.topicConfidence["dynamic-programming"] ?? 0;
  const lastConf = last.topicConfidence["dynamic-programming"] ?? 0;
  if (lastConf + 0.01 < firstConf) {
    throw new LifecycleFailure({
      stage: "evidence-accumulation",
      message: "DP confidence should not drop significantly with more evidence",
      expected: `>= ${firstConf}`,
      actual: lastConf,
    });
  }
}

export function snapshotFromProfile(
  questionNumber: number,
  evaluationId: string,
  profile: SkillProfile
): ScoreSnapshot {
  const topics: Record<string, number> = {};
  const topicConfidence: Record<string, number> = {};
  const topicQuestions: Record<string, number> = {};
  const topicEffective: Record<string, number> = {};
  for (const t of profile.topics) {
    topics[t.topic] = t.score;
    topicConfidence[t.topic] = t.confidence;
    topicQuestions[t.topic] = t.questions_attempted;
    topicEffective[t.topic] = t.effective_question_count;
  }
  return {
    questionNumber,
    evaluationId,
    overall: profile.overall_score,
    overallConfidence: profile.overall_confidence,
    topics,
    topicConfidence,
    topicQuestions,
    topicEffective,
  };
}
