import {
  getConfigValue,
  loadConfig,
  setConfigValue,
  initStorage,
} from "../storage/config-store.js";
import { DEFAULT_CONFIG } from "../schemas/config.js";
import { printError, printSuccess } from "../utils/display.js";

export async function runConfigGet(key?: string): Promise<void> {
  initStorage();
  const config = loadConfig();

  if (!key) {
    console.log(JSON.stringify(config, null, 2));
    return;
  }

  try {
    const value = getConfigValue(key);
    console.log(String(value));
  } catch (err) {
    printError(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

export async function runConfigSet(key: string, value: string): Promise<void> {
  initStorage();
  try {
    const next = setConfigValue(key, value);
    printSuccess(`Set ${key} = ${(next as Record<string, unknown>)[key]}`);
  } catch (err) {
    printError(err instanceof Error ? err.message : String(err));
    console.log(`Valid keys: ${Object.keys(DEFAULT_CONFIG).join(", ")}`);
    process.exitCode = 1;
  }
}
