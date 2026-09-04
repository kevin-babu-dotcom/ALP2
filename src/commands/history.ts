import { loadConfig, initStorage } from "../storage/config-store.js";
import { listHistory } from "../storage/evaluations.js";
import { printHistory } from "../utils/display.js";

export async function runHistory(options: { limit?: string }): Promise<void> {
  initStorage();
  const config = loadConfig();
  const limit = options.limit ? parseInt(options.limit, 10) : undefined;
  const entries = listHistory(config.storage_directory, limit);
  printHistory(entries, config.display_scale);
}
