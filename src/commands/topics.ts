import chalk from "chalk";
import { loadConfig, initStorage } from "../storage/config-store.js";
import { loadAllEvaluations } from "../storage/evaluations.js";
import { aggregateTopicScores } from "../aggregation/topic-scores.js";
import { printInfo } from "../utils/display.js";
import { formatPercent, formatTopic, padLabel } from "../utils/format.js";
import { TOPICS } from "../schemas/taxonomy.js";

export async function runTopics(options: {
  all?: boolean;
  json?: boolean;
}): Promise<void> {
  initStorage();
  const config = loadConfig();

  if (options.all) {
    if (options.json) {
      console.log(JSON.stringify(TOPICS, null, 2));
      return;
    }
    console.log(chalk.bold(`Supported topics (${TOPICS.length})`));
    console.log();
    for (const t of TOPICS) {
      console.log(`  ${t}`);
    }
    console.log();
    return;
  }

  const evaluations = loadAllEvaluations(config.storage_directory);
  if (evaluations.length === 0) {
    printInfo("No evaluations yet. Run `lcs evaluate` first.");
    console.log();
    console.log(chalk.dim(`Full taxonomy: ${TOPICS.length} topics. Use --all to list.`));
    return;
  }

  const profiles = aggregateTopicScores(evaluations, {
    displayScale: config.display_scale,
    recencyHalfLifeDays: config.recency_half_life_days,
    evidenceScale: config.evidence_scale,
  });

  if (options.json) {
    console.log(JSON.stringify(profiles, null, 2));
    return;
  }

  console.log();
  console.log(chalk.bold("Topics with evidence"));
  console.log(chalk.dim("─".repeat(50)));

  for (const p of profiles) {
    console.log(
      `${padLabel(formatTopic(p.topic), 28)}${p.score.toFixed(1).padStart(6)}  ` +
        chalk.dim(
          `n=${p.questions_attempted}  conf=${formatPercent(p.confidence)}  ${p.trend}`
        )
    );
  }

  console.log();
  console.log(chalk.dim(`${profiles.length} topics · use \`lcs score <topic>\` for detail`));
  console.log(chalk.dim(`Full taxonomy: lcs topics --all`));
  console.log();
}
