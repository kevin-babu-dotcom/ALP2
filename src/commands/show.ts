import chalk from "chalk";
import { loadConfig, initStorage } from "../storage/config-store.js";
import { loadEvaluation } from "../storage/evaluations.js";
import { printError, printEvaluationSummary } from "../utils/display.js";
import { formatTopic, padLabel } from "../utils/format.js";
import { toDisplayScore } from "../schemas/evaluation.js";

export async function runShow(
  id: string,
  options: { json?: boolean; full?: boolean }
): Promise<void> {
  initStorage();
  const config = loadConfig();

  let record;
  try {
    record = loadEvaluation(id, config.storage_directory);
  } catch (err) {
    printError(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
    return;
  }

  if (!record) {
    printError(`Evaluation not found: ${id}`);
    process.exitCode = 1;
    return;
  }

  if (options.json) {
    console.log(JSON.stringify(record, null, 2));
    return;
  }

  printEvaluationSummary(record, config.display_scale);

  console.log(chalk.bold("Feedback"));
  console.log(record.feedback.summary);
  console.log();

  if (record.feedback.what_was_done_well.length) {
    console.log(chalk.bold("Done well"));
    for (const s of record.feedback.what_was_done_well) {
      console.log(chalk.green(`  • ${s}`));
    }
    console.log();
  }

  if (record.feedback.what_could_be_improved.length) {
    console.log(chalk.bold("Improve"));
    for (const s of record.feedback.what_could_be_improved) {
      console.log(chalk.yellow(`  • ${s}`));
    }
    console.log();
  }

  if (record.feedback.better_approach) {
    console.log(chalk.bold("Better approach"));
    console.log(record.feedback.better_approach);
    console.log();
  }

  if (options.full) {
    console.log(chalk.bold("Difficulty dimensions"));
    for (const [k, v] of Object.entries(record.difficulty_dimensions)) {
      console.log(
        `  ${padLabel(k, 22)}${toDisplayScore(v, config.display_scale)}`
      );
    }
    console.log();

    console.log(chalk.bold("Topic evidence"));
    for (const t of record.topics) {
      console.log(`  ${formatTopic(t.topic)}: ${t.evidence}`);
    }
    console.log();

    console.log(chalk.dim(`Fingerprint: ${record.duplicate_analysis.problem_fingerprint}`));
    console.log(chalk.dim(`Model: ${record.model.model}`));
    console.log(
      chalk.dim(
        `Versions: schema=${record.schema_version} scoring=${record.scoring_version} prompt=${record.prompt_version}`
      )
    );
    console.log();
  }
}
