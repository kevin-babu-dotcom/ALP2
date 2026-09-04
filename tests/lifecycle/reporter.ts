import chalk from "chalk";
import type { EvaluationRecord } from "../../src/schemas/evaluation.js";
import type { SkillProfile, TopicSkillProfile } from "../../src/aggregation/types.js";
import { toDisplayScore } from "../../src/schemas/evaluation.js";
import { topicDisplayName } from "../../src/schemas/taxonomy.js";
import type { LifecycleQuestion } from "../fixtures/lifecycle/questions.js";
import type { ScoreSnapshot } from "./types.js";

const bold = chalk.bold;
const dim = chalk.dim;
const green = chalk.green;
const yellow = chalk.yellow;
const cyan = chalk.cyan;
const red = chalk.red;

export function banner(title: string): void {
  console.log();
  console.log(bold("══════════════════════════════════════════"));
  console.log(bold(` ${title}`));
  console.log(bold("══════════════════════════════════════════"));
  console.log();
}

export function printStart(): void {
  banner("LeetCode Score Lifecycle Test");
  console.log("Starting new test profile...");
  console.log();
  console.log("Evaluations: 0");
  console.log("Topics: 0");
  console.log();
}

export function printQuestionHeader(
  q: LifecycleQuestion,
  index: number,
  total: number
): void {
  banner(`Question ${index} / ${total}`);
  console.log(bold(q.title));
  console.log(`Difficulty: ${q.difficulty}`);
  console.log();
  console.log("Topics expected:");
  for (const t of q.expectedTopics) {
    console.log(`  - ${topicDisplayName(t)}`);
  }
  console.log();
  console.log(dim(`Quality profile: ${q.quality}`));
  console.log();
  console.log("Submitting solution...");
  console.log();
  console.log(dim(q.code.trim().split("\n").slice(0, 8).join("\n")));
  if (q.code.trim().split("\n").length > 8) {
    console.log(dim("  ..."));
  }
  console.log();
  console.log("Evaluating...");
  console.log();
}

export function printEvaluationResult(record: EvaluationRecord, scale = 100): void {
  console.log(bold("Result"));
  console.log(dim("─────────────────────────────"));
  console.log();

  const rows: [string, number][] = [
    ["Correctness", record.analysis.correctness.score],
    ["Algorithm", record.analysis.algorithmic_reasoning.score],
    ["Time Complexity", record.analysis.time_efficiency.score],
    ["Space Complexity", record.analysis.space_efficiency.score],
    ["Code Quality", record.analysis.code_quality.score],
  ];

  for (const [label, score] of rows) {
    console.log(
      `${label.padEnd(22)}${String(Math.round(toDisplayScore(score, scale))).padStart(4)}`
    );
  }

  console.log();
  console.log(`Time                    ${cyan(record.complexity.estimated_time_complexity)}`);
  console.log(`Space                   ${cyan(record.complexity.estimated_space_complexity)}`);
  console.log();
  console.log(bold("Topics"));
  console.log();

  for (const t of record.topics) {
    console.log(topicDisplayName(t.topic));
    console.log(
      `  mastery${"".padEnd(14)}${Math.round(toDisplayScore(t.mastery_score, scale))}`
    );
    console.log(
      `  relevance${"".padEnd(12)}${Math.round(t.relevance_weight * scale)}`
    );
    console.log(
      `  difficulty${"".padEnd(11)}${Math.round(t.difficulty_weight * scale)}`
    );
    console.log();
  }

  const overall = toDisplayScore(
    record.overall.derived_solution_score ?? record.overall.solution_score,
    scale
  );
  console.log(`${"Overall".padEnd(22)}${bold(String(Math.round(overall)))}`);
  console.log();
  console.log(dim(`Evaluation ID: ${record.id}`));
  if (record.duplicate_analysis.possible_duplicate) {
    console.log(
      yellow(
        `⚠ Duplicate detected (prior=${record.duplicate_analysis.prior_attempt_count}, mult=${record.duplicate_analysis.evidence_multiplier})`
      )
    );
  }
  console.log();
}

export function printProfileAfter(
  questionNumber: number,
  profile: SkillProfile,
  prev: ScoreSnapshot | null
): void {
  console.log(bold(`Current Skill Profile After Question ${questionNumber}`));
  console.log();
  console.log(
    `Overall${"".padEnd(18)}${profile.overall_score.toFixed(1)}`
  );
  console.log(
    `Confidence${"".padEnd(14)}${Math.round(profile.overall_confidence * 100)}%`
  );
  console.log();

  const topTopics = profile.topics.slice(0, 12);
  for (const t of topTopics) {
    console.log(
      `${topicDisplayName(t.topic).padEnd(22)}${t.score.toFixed(1)}`
    );
  }
  console.log();

  if (prev) {
    console.log(bold("Score Changes"));
    console.log();
    const overallDelta = profile.overall_score - prev.overall;
    if (Math.abs(overallDelta) >= 0.05) {
      console.log(
        `Overall${"".padEnd(18)}${formatDelta(overallDelta)}`
      );
    }
    const allTopics = new Set([
      ...Object.keys(prev.topics),
      ...profile.topics.map((t) => t.topic),
    ]);
    for (const topic of allTopics) {
      const before = prev.topics[topic] ?? 0;
      const after =
        profile.topics.find((t) => t.topic === topic)?.score ?? 0;
      const delta = after - before;
      if (Math.abs(delta) >= 0.5) {
        console.log(
          `${topicDisplayName(topic).padEnd(22)}${formatDelta(delta)}`
        );
      }
    }
    console.log();
  }
}

function formatDelta(n: number): string {
  const s = (n >= 0 ? "+" : "") + n.toFixed(1);
  return n >= 0 ? green(s) : red(s);
}

export function printFinalProfile(profile: SkillProfile, meta: {
  totalEvals: number;
  uniqueProblems: number;
}): void {
  banner("FINAL SKILL PROFILE");
  console.log(`Questions Attempted${"".padEnd(7)}${meta.totalEvals}`);
  console.log(`Unique Questions${"".padEnd(10)}${meta.uniqueProblems}`);
  console.log(`Evaluations${"".padEnd(15)}${meta.totalEvals}`);
  console.log();
  console.log(`Overall Score${"".padEnd(13)}${bold(profile.overall_score.toFixed(1))}`);
  console.log(
    `Overall Confidence${"".padEnd(8)}${Math.round(profile.overall_confidence * 100)}%`
  );
  console.log();

  for (const [cat, topics] of Object.entries(profile.categories)) {
    console.log(dim("──────────────────────────────────────────"));
    console.log(bold(cat.toUpperCase()));
    console.log(dim("──────────────────────────────────────────"));
    console.log();
    for (const t of topics) {
      console.log(
        `${topicDisplayName(t.topic).padEnd(24)}${t.score.toFixed(1).padStart(6)}   ${bar(t.score)}`
      );
    }
    console.log();
  }

  const established = profile.topics.filter(
    (t) => t.questions_attempted >= 2 && t.effective_question_count >= 0.8
  );
  const strongest = [...established].sort((a, b) => b.score - a.score).slice(0, 5);
  const weakest = [...established].sort((a, b) => a.score - b.score).slice(0, 5);

  if (strongest.length) {
    console.log(dim("──────────────────────────────────────────"));
    console.log(bold("STRONGEST TOPICS"));
    console.log(dim("──────────────────────────────────────────"));
    console.log();
    strongest.forEach((t, i) => {
      console.log(
        `${i + 1}. ${topicDisplayName(t.topic).padEnd(22)}${t.score.toFixed(1)}`
      );
    });
    console.log();
  }

  if (weakest.length) {
    console.log(dim("──────────────────────────────────────────"));
    console.log(bold("WEAKEST ESTABLISHED TOPICS"));
    console.log(dim("──────────────────────────────────────────"));
    console.log();
    weakest.forEach((t, i) => {
      console.log(
        `${i + 1}. ${topicDisplayName(t.topic).padEnd(22)}${t.score.toFixed(1)}`
      );
    });
    console.log();
  }
}

function bar(score: number, width = 10): string {
  const filled = Math.round((score / 100) * width);
  return "█".repeat(Math.max(0, filled)) + "░".repeat(Math.max(0, width - filled));
}

export function printEvolution(snapshots: ScoreSnapshot[]): void {
  console.log(bold("Overall Score Evolution"));
  console.log();
  for (const s of snapshots) {
    const q = String(s.questionNumber).padStart(2, "0");
    console.log(`Q${q}   ${s.overall.toFixed(1)}`);
  }
  console.log();
}

export function printTopicEvolution(
  snapshots: ScoreSnapshot[],
  topic: string
): void {
  const series = snapshots
    .map((s) => ({
      q: s.questionNumber,
      score: s.topics[topic],
      conf: s.topicConfidence[topic],
    }))
    .filter((x) => x.score !== undefined);

  if (series.length === 0) return;

  console.log(bold(topicDisplayName(topic)));
  console.log();
  for (const x of series) {
    console.log(`Q${String(x.q).padStart(2, "0")}  ${x.score!.toFixed(0)}`);
  }
  console.log();
  console.log(bold("Confidence"));
  console.log();
  for (const x of series) {
    if (x.conf !== undefined) {
      console.log(
        `Q${String(x.q).padStart(2, "0")}  ${Math.round(x.conf * 100)}%`
      );
    }
  }
  console.log();
}

export function printSuccess(summary: {
  questions: number;
  evaluations: number;
  unique: number;
  overall: number;
  confidence: number;
  durationMs: number;
}): void {
  banner("LIFECYCLE TEST PASSED");
  console.log(green(`${summary.questions} questions evaluated`));
  console.log(green(`${summary.evaluations} evaluations stored`));
  console.log(green(`${summary.unique} unique problems`));
  console.log(green("All schemas valid"));
  console.log(green("All evaluations immutable"));
  console.log(green("Duplicate detection verified"));
  console.log(green("Aggregation verified"));
  console.log(green("Restart persistence verified"));
  console.log(green("Score rebuild verified"));
  console.log(green("CLI commands verified"));
  console.log(green("JSON export verified"));
  console.log();
  console.log(`Final Overall Score: ${summary.overall.toFixed(1)}`);
  console.log(`Confidence: ${Math.round(summary.confidence * 100)}%`);
  console.log();
  console.log(`Duration: ${(summary.durationMs / 1000).toFixed(2)}s`);
  console.log();
}

export function printFailure(err: LifecycleFailure): void {
  console.error();
  console.error(red(bold("Lifecycle test failed")));
  console.error();
  if (err.questionNumber != null) {
    console.error(`Question: ${err.questionNumber}${err.total != null ? ` / ${err.total}` : ""}`);
  }
  if (err.problem) console.error(`Problem: ${err.problem}`);
  console.error(`Stage: ${err.stage}`);
  console.error();
  if (err.expected !== undefined) {
    console.error(`Expected:\n${formatVal(err.expected)}`);
  }
  if (err.actual !== undefined) {
    console.error(`Received:\n${formatVal(err.actual)}`);
  }
  if (err.evaluationId) {
    console.error(`Evaluation ID: ${err.evaluationId}`);
  }
  if (err.message) {
    console.error();
    console.error(err.message);
  }
  console.error();
}

function formatVal(v: unknown): string {
  if (typeof v === "string") return v;
  return JSON.stringify(v, null, 2);
}

export class LifecycleFailure extends Error {
  questionNumber?: number;
  total?: number;
  problem?: string;
  stage: string;
  expected?: unknown;
  actual?: unknown;
  evaluationId?: string;

  constructor(opts: {
    message: string;
    stage: string;
    questionNumber?: number;
    total?: number;
    problem?: string;
    expected?: unknown;
    actual?: unknown;
    evaluationId?: string;
  }) {
    super(opts.message);
    this.name = "LifecycleFailure";
    this.stage = opts.stage;
    this.questionNumber = opts.questionNumber;
    this.total = opts.total;
    this.problem = opts.problem;
    this.expected = opts.expected;
    this.actual = opts.actual;
    this.evaluationId = opts.evaluationId;
  }
}

export function assertTopicDetail(detail: TopicSkillProfile | null, label: string): void {
  if (!detail) {
    console.log(dim(`(no profile yet for ${label})`));
    return;
  }
  console.log(bold(topicDisplayName(detail.topic)));
  console.log(`Score: ${detail.score.toFixed(1)} / 100`);
  console.log(`Confidence: ${Math.round(detail.confidence * 100)}%`);
  console.log(`Questions: ${detail.questions_attempted}`);
  console.log(`Effective: ${detail.effective_question_count.toFixed(1)}`);
  console.log();
}
