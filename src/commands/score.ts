import { loadConfig, initStorage } from "../storage/config-store.js";
import { loadAllEvaluations } from "../storage/evaluations.js";
import {
  buildSkillProfile,
  getTopicProfile,
} from "../aggregation/topic-scores.js";
import {
  printError,
  printInfo,
  printSkillProfile,
  printTopicDetail,
} from "../utils/display.js";
import { isValidTopic, TOPICS } from "../schemas/taxonomy.js";

export async function runScore(topic?: string): Promise<void> {
  initStorage();
  const config = loadConfig();
  const evaluations = loadAllEvaluations(config.storage_directory);

  if (evaluations.length === 0) {
    printInfo("No evaluations yet. Run `lcs evaluate` first.");
    return;
  }

  const aggOptions = {
    displayScale: config.display_scale,
    recencyHalfLifeDays: config.recency_half_life_days,
    evidenceScale: config.evidence_scale,
  };

  if (topic) {
    const normalized = topic.toLowerCase().trim();
    // Accept both kebab-case and display-ish input
    const resolved =
      TOPICS.find((t) => t === normalized) ??
      TOPICS.find((t) => t.replace(/-/g, "") === normalized.replace(/[-\s]/g, "")) ??
      TOPICS.find((t) => t.includes(normalized));

    if (!resolved && !isValidTopic(normalized)) {
      // Still try aggregation with raw string
    }

    const profile = getTopicProfile(
      evaluations,
      resolved ?? normalized,
      aggOptions
    );

    if (!profile) {
      printError(
        `No score data for topic "${topic}". Run \`lcs topics\` to list topics with data.`
      );
      process.exitCode = 1;
      return;
    }

    printTopicDetail(profile, config.display_scale);
    return;
  }

  const profile = buildSkillProfile(evaluations, aggOptions);
  printSkillProfile(profile, config.display_scale);
}
