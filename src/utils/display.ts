import chalk from "chalk";
import type { EvaluationRecord } from "../schemas/evaluation.js";
import { toDisplayScore } from "../schemas/evaluation.js";
import type { TopicSkillProfile, SkillProfile } from "../aggregation/types.js";
import {
  divider,
  formatPercent,
  formatScore,
  formatTopic,
  padLabel,
  truncate,
} from "./format.js";
import { topicDisplayName } from "../schemas/taxonomy.js";

const dim = chalk.dim;
const bold = chalk.bold;
const green = chalk.green;
const yellow = chalk.yellow;
const cyan = chalk.cyan;
const red = chalk.red;
const magenta = chalk.magenta;

function scoreColor(displayScore: number): (s: string) => string {
  if (displayScore >= 80) return green;
  if (displayScore >= 60) return yellow;
  return red;
}

export function printEvaluationSummary(
  record: EvaluationRecord,
  scale = 100
): void {
  const title = record.problem.title || "Untitled Problem";
  const overall = toDisplayScore(record.overall.derived_solution_score ?? record.overall.solution_score, scale);

  console.log();
  console.log(bold(title));
  console.log(dim(divider()));
  console.log();

  const dims: [string, number][] = [
    ["Correctness", record.analysis.correctness.score],
    ["Algorithm", record.analysis.algorithmic_reasoning.score],
    ["Data Structures", record.analysis.data_structure_selection.score],
    ["Time Complexity", record.analysis.time_efficiency.score],
    ["Space Complexity", record.analysis.space_efficiency.score],
    ["Code Quality", record.analysis.code_quality.score],
    ["Edge Cases", record.analysis.edge_case_handling.score],
    ["Readability", record.analysis.readability.score],
  ];

  for (const [label, score] of dims) {
    const d = toDisplayScore(score, scale);
    console.log(`${padLabel(label, 22)}${scoreColor(d)(formatScore(score, scale, 0))}`);
  }

  console.log();
  console.log(bold("Complexity"));
  console.log(
    `${padLabel("Time", 22)}${cyan(record.complexity.estimated_time_complexity)}` +
      dim(`  (optimal ${record.complexity.optimal_time_complexity})`)
  );
  console.log(
    `${padLabel("Space", 22)}${cyan(record.complexity.estimated_space_complexity)}` +
      dim(`  (optimal ${record.complexity.optimal_space_complexity})`)
  );

  if (record.topics.length > 0) {
    console.log();
    console.log(bold("Topics"));
    for (const t of record.topics) {
      const mastery = toDisplayScore(t.mastery_score, scale);
      const rel = t.relevance_weight.toFixed(2);
      console.log(
        `${padLabel(formatTopic(t.topic), 22)}${scoreColor(mastery)(formatScore(t.mastery_score, scale, 0))}` +
          dim(` × ${rel} relevance`)
      );
    }
  }

  if (record.errors && record.errors.length > 0) {
    console.log();
    console.log(bold(red("Errors")));
    for (const e of record.errors) {
      console.log(`  ${red("•")} ${e.type}: ${truncate(e.description, 80)}`);
    }
  }

  console.log();
  console.log(
    `${padLabel("Overall", 22)}${scoreColor(overall)(bold(formatScore(
      record.overall.derived_solution_score ?? record.overall.solution_score,
      scale,
      0
    )))} ${dim(`/ ${scale}`)}`
  );

  if (record.feedback.summary) {
    console.log();
    console.log(dim(truncate(record.feedback.summary, 200)));
  }

  if (record.duplicate_analysis.possible_duplicate) {
    console.log();
    console.log(
      yellow(
        `⚠ Possible duplicate (prior attempts: ${record.duplicate_analysis.prior_attempt_count}). Evidence reduced.`
      )
    );
  }

  console.log();
  console.log(dim("Saved evaluation:"));
  console.log(magenta(record.id));
  console.log();
}

export function printSkillProfile(profile: SkillProfile, scale = 100): void {
  void scale;
  console.log();
  console.log(bold("LeetCode Skill Profile"));
  console.log();

  const overall = profile.overall_score;
  console.log(
    `${padLabel("Overall", 26)}${scoreColor(overall)(bold(overall.toFixed(1)))}`
  );
  console.log();

  for (const [category, topics] of Object.entries(profile.categories)) {
    if (topics.length === 0) continue;
    console.log(bold(category));
    for (const t of topics) {
      console.log(
        `${padLabel(formatTopic(t.topic), 26)}${scoreColor(t.score)(t.score.toFixed(1))}`
      );
    }
    console.log();
  }

  if (profile.uncategorized.length > 0) {
    console.log(bold("Other"));
    for (const t of profile.uncategorized) {
      console.log(
        `${padLabel(formatTopic(t.topic), 26)}${scoreColor(t.score)(t.score.toFixed(1))}`
      );
    }
    console.log();
  }

  console.log(
    dim(
      `${profile.total_evaluations} evaluation(s) · confidence ${formatPercent(profile.overall_confidence)}`
    )
  );
  console.log();
}

export function printTopicDetail(detail: TopicSkillProfile, scale = 100): void {
  console.log();
  console.log(bold(topicDisplayName(detail.topic)));
  console.log();
  console.log(`Score: ${scoreColor(detail.score)(bold(detail.score.toFixed(1)))} / ${scale}`);
  console.log(`Confidence: ${formatPercent(detail.confidence)}`);
  console.log(`Questions: ${detail.questions_attempted}`);
  console.log(`Effective evidence: ${detail.effective_question_count.toFixed(1)}`);
  console.log();

  if (detail.by_difficulty) {
    console.log(`${padLabel("Easy:", 10)}${formatDiffScore(detail.by_difficulty.easy)}`);
    console.log(`${padLabel("Medium:", 10)}${formatDiffScore(detail.by_difficulty.medium)}`);
    console.log(`${padLabel("Hard:", 10)}${formatDiffScore(detail.by_difficulty.hard)}`);
    console.log();
  }

  console.log(bold("Trend:"));
  if (detail.trend_series && detail.trend_series.length > 0) {
    console.log(detail.trend_series.map((s) => s.toFixed(0)).join(" → "));
  } else {
    console.log(dim(detail.trend));
  }
  console.log(dim(`(${detail.trend})`));
  console.log();

  if (detail.strong_areas.length > 0) {
    console.log(bold("Strong areas:"));
    for (const s of detail.strong_areas) {
      console.log(green(`- ${s}`));
    }
    console.log();
  }

  if (detail.weak_areas.length > 0) {
    console.log(bold("Weak areas:"));
    for (const s of detail.weak_areas) {
      console.log(yellow(`- ${s}`));
    }
    console.log();
  }
}

function formatDiffScore(v: number | null): string {
  if (v === null || Number.isNaN(v)) return dim("—");
  return scoreColor(v)(v.toFixed(0));
}

export function printHistory(
  entries: Array<{
    id: string;
    created_at: string;
    title: string;
    difficulty: string;
    overall_score: number;
    language: string;
  }>,
  scale = 100
): void {
  if (entries.length === 0) {
    console.log(dim("No evaluations yet. Run `lcs evaluate` to get started."));
    return;
  }

  console.log();
  console.log(bold("Evaluation History"));
  console.log(dim(divider("─", 60)));

  for (const e of entries) {
    const date = e.created_at.slice(0, 10);
    const score = toDisplayScore(e.overall_score, scale);
    console.log(
      `${dim(date)}  ${scoreColor(score)(padLabel(formatScore(e.overall_score, scale, 0), 5))}  ` +
        `${padLabel(e.difficulty, 8)}  ${truncate(e.title, 36)}  ` +
        dim(e.id.slice(0, 8))
    );
  }
  console.log();
  console.log(dim(`${entries.length} total`));
  console.log();
}

export function printError(message: string): void {
  console.error(red(`Error: ${message}`));
}

export function printSuccess(message: string): void {
  console.log(green(message));
}

export function printInfo(message: string): void {
  console.log(cyan(message));
}
