import { initStorage, loadConfig } from "../storage/config-store.js";
import { printSuccess, printInfo } from "../utils/display.js";

export async function runInit(options: { dir?: string }): Promise<void> {
  const { root, created } = initStorage(options.dir);
  const config = loadConfig(root);

  if (created) {
    printSuccess(`Initialized leetcode-score storage at ${root}`);
  } else {
    printInfo(`Storage already exists at ${root}`);
  }

  console.log();
  console.log("Config:");
  console.log(`  model:             ${config.model}`);
  console.log(`  temperature:       ${config.temperature}`);
  console.log(`  storage_directory: ${config.storage_directory}`);
  console.log(`  display_scale:     ${config.display_scale}`);
  console.log();
  console.log("Set your OpenAI API key:");
  console.log("  export OPENAI_API_KEY=sk-...");
  console.log();
  console.log("Then evaluate a solution:");
  console.log("  lcs evaluate");
  console.log();
}
