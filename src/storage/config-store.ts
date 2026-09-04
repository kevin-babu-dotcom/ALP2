import fs from "node:fs";
import path from "node:path";
import {
  AppConfigSchema,
  DEFAULT_CONFIG,
  type AppConfig,
} from "../schemas/config.js";
import { configPath, expandHome, storageRoot } from "../utils/paths.js";

/**
 * Resolve storage root with precedence:
 * 1. Explicit path argument
 * 2. LEETCODE_SCORE_DIR environment variable
 * 3. Default ~/.leetcode-score
 */
export function resolveStorageRoot(explicit?: string): string {
  if (explicit) return expandHome(explicit);
  if (process.env.LEETCODE_SCORE_DIR?.trim()) {
    return expandHome(process.env.LEETCODE_SCORE_DIR.trim());
  }
  return storageRoot(DEFAULT_CONFIG.storage_directory);
}

export function ensureStorageDir(root?: string): string {
  const dir = resolveStorageRoot(root);
  const evaluations = path.join(dir, "evaluations");
  fs.mkdirSync(evaluations, { recursive: true });
  return dir;
}

export function loadConfig(root?: string): AppConfig {
  const dir = resolveStorageRoot(root);
  const file = configPath(dir);

  if (!fs.existsSync(file)) {
    return {
      ...DEFAULT_CONFIG,
      storage_directory: dir,
    };
  }

  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const parsed = AppConfigSchema.safeParse({
      ...DEFAULT_CONFIG,
      ...(raw as object),
      // Explicit root / LEETCODE_SCORE_DIR always wins over config.json path
      storage_directory: dir,
    });
    if (!parsed.success) {
      return { ...DEFAULT_CONFIG, storage_directory: dir };
    }
    return {
      ...parsed.data,
      storage_directory: dir,
    };
  } catch {
    return { ...DEFAULT_CONFIG, storage_directory: dir };
  }
}

export function saveConfig(config: AppConfig, root?: string): void {
  const dir = ensureStorageDir(root ?? config.storage_directory);
  const file = configPath(dir);
  const toWrite = AppConfigSchema.parse(config);
  fs.writeFileSync(file, JSON.stringify(toWrite, null, 2) + "\n", "utf8");
}

export function getConfigValue(key: string, root?: string): unknown {
  const config = loadConfig(root);
  if (!(key in config)) {
    throw new Error(`Unknown config key: ${key}`);
  }
  return (config as Record<string, unknown>)[key];
}

export function setConfigValue(
  key: string,
  value: string,
  root?: string
): AppConfig {
  const config = loadConfig(root);
  if (!(key in DEFAULT_CONFIG)) {
    throw new Error(
      `Unknown config key: ${key}. Valid keys: ${Object.keys(DEFAULT_CONFIG).join(", ")}`
    );
  }

  const next: AppConfig = { ...config };
  const current = (DEFAULT_CONFIG as Record<string, unknown>)[key];

  if (typeof current === "number") {
    const n = Number(value);
    if (Number.isNaN(n)) throw new Error(`Expected number for ${key}`);
    (next as Record<string, unknown>)[key] = n;
  } else if (typeof current === "boolean") {
    (next as Record<string, unknown>)[key] = value === "true" || value === "1";
  } else {
    (next as Record<string, unknown>)[key] = value;
  }

  const parsed = AppConfigSchema.parse(next);
  saveConfig(parsed, root ?? parsed.storage_directory);
  return parsed;
}

export function initStorage(customDir?: string): {
  root: string;
  created: boolean;
} {
  const root = ensureStorageDir(customDir);
  const cfgFile = configPath(root);
  let created = false;

  if (!fs.existsSync(cfgFile)) {
    saveConfig({ ...DEFAULT_CONFIG, storage_directory: root }, root);
    created = true;
  }

  const indexFile = path.join(root, "index.json");
  if (!fs.existsSync(indexFile)) {
    fs.writeFileSync(
      indexFile,
      JSON.stringify(
        {
          version: 1,
          updated_at: new Date().toISOString(),
          evaluations: [],
          fingerprints: {},
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
    created = true;
  }

  return { root, created };
}
