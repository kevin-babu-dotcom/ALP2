import fs from "node:fs";
import { loadConfig, initStorage } from "../storage/config-store.js";
import { loadAllEvaluations } from "../storage/evaluations.js";
import { buildSkillProfile } from "../aggregation/topic-scores.js";
import { printError, printSuccess } from "../utils/display.js";

export async function runExport(options: {
  format?: string;
  output?: string;
  what?: string;
}): Promise<void> {
  initStorage();
  const config = loadConfig();
  const format = (options.format ?? "json").toLowerCase();
  const what = (options.what ?? "evaluations").toLowerCase();

  if (format !== "json" && format !== "csv") {
    printError(`Unsupported format: ${format}. Use json or csv.`);
    process.exitCode = 1;
    return;
  }

  const evaluations = loadAllEvaluations(config.storage_directory);
  let content: string;
  let defaultName: string;

  if (what === "scores" || what === "profile") {
    const profile = buildSkillProfile(evaluations, {
      displayScale: config.display_scale,
      recencyHalfLifeDays: config.recency_half_life_days,
      evidenceScale: config.evidence_scale,
    });

    if (format === "json") {
      content = JSON.stringify(profile, null, 2) + "\n";
      defaultName = "scores.json";
    } else {
      content = topicScoresToCsv(profile.topics);
      defaultName = "scores.csv";
    }
  } else {
    if (format === "json") {
      content = JSON.stringify(evaluations, null, 2) + "\n";
      defaultName = "evaluations.json";
    } else {
      content = evaluationsToCsv(evaluations);
      defaultName = "evaluations.csv";
    }
  }

  const outPath = options.output ?? defaultName;

  if (options.output || !process.stdout.isTTY) {
    // If --output specified, write file; also if piping could write stdout
  }

  if (options.output) {
    fs.writeFileSync(outPath, content, "utf8");
    printSuccess(`Exported to ${outPath}`);
  } else {
    // Default: write to file in cwd
    fs.writeFileSync(defaultName, content, "utf8");
    printSuccess(`Exported to ${defaultName}`);
  }
}

function evaluationsToCsv(
  evaluations: ReturnType<typeof loadAllEvaluations>
): string {
  const headers = [
    "id",
    "created_at",
    "title",
    "difficulty",
    "language",
    "solution_score",
    "weighted_score",
    "time_complexity",
    "space_complexity",
    "topics",
    "fingerprint",
  ];

  const rows = evaluations.map((e) => [
    e.id,
    e.created_at,
    csvEscape(e.problem.title),
    e.problem.difficulty,
    e.submission.language,
    String(e.overall.derived_solution_score ?? e.overall.solution_score),
    String(e.overall.weighted_score),
    csvEscape(e.complexity.estimated_time_complexity),
    csvEscape(e.complexity.estimated_space_complexity),
    csvEscape(e.topics.map((t) => t.topic).join("|")),
    e.duplicate_analysis.problem_fingerprint,
  ]);

  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n") + "\n";
}

function topicScoresToCsv(
  topics: Array<{
    topic: string;
    score: number;
    confidence: number;
    questions_attempted: number;
    effective_question_count: number;
    average_difficulty: number;
    recent_score: number;
    trend: string;
  }>
): string {
  const headers = [
    "topic",
    "score",
    "confidence",
    "questions_attempted",
    "effective_question_count",
    "average_difficulty",
    "recent_score",
    "trend",
  ];
  const rows = topics.map((t) => [
    t.topic,
    String(t.score),
    String(t.confidence),
    String(t.questions_attempted),
    String(t.effective_question_count),
    String(t.average_difficulty),
    String(t.recent_score),
    t.trend,
  ]);
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n") + "\n";
}

function csvEscape(s: string): string {
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
