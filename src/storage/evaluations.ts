import fs from "node:fs";
import path from "node:path";
import {
  EvaluationRecordSchema,
  type EvaluationRecord,
} from "../schemas/evaluation.js";
import {
  IndexSchema,
  type EvaluationIndex,
  type IndexEntry,
} from "../schemas/config.js";
import {
  evaluationFilePath,
  evaluationsDir,
  indexPath,
} from "../utils/paths.js";
import { ensureStorageDir, loadConfig } from "./config-store.js";

export function emptyIndex(): EvaluationIndex {
  return {
    version: 1,
    updated_at: new Date().toISOString(),
    evaluations: [],
    fingerprints: {},
  };
}

export function loadIndex(root?: string): EvaluationIndex {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const file = indexPath(dir);

  if (!fs.existsSync(file)) {
    return emptyIndex();
  }

  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const parsed = IndexSchema.safeParse(raw);
    if (!parsed.success) {
      // Attempt partial recovery
      const obj = raw as Partial<EvaluationIndex>;
      return {
        version: obj.version ?? 1,
        updated_at: obj.updated_at ?? new Date().toISOString(),
        evaluations: Array.isArray(obj.evaluations) ? obj.evaluations : [],
        fingerprints: obj.fingerprints ?? {},
      };
    }
    return parsed.data;
  } catch {
    return emptyIndex();
  }
}

export function saveIndex(index: EvaluationIndex, root?: string): void {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const file = indexPath(dir);
  const next: EvaluationIndex = {
    ...index,
    updated_at: new Date().toISOString(),
  };
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n", "utf8");
}

export function saveEvaluation(
  record: EvaluationRecord,
  root?: string
): string {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const file = evaluationFilePath(dir, record.id);

  // Validate before write
  const validated = EvaluationRecordSchema.parse(record);
  fs.writeFileSync(file, JSON.stringify(validated, null, 2) + "\n", "utf8");

  // Update index
  const index = loadIndex(dir);
  const entry: IndexEntry = {
    id: validated.id,
    created_at: validated.created_at,
    title: validated.problem.title,
    difficulty: validated.problem.difficulty,
    language: validated.submission.language,
    overall_score:
      validated.overall.derived_solution_score ?? validated.overall.solution_score,
    fingerprint: validated.duplicate_analysis.problem_fingerprint,
    topics: validated.topics.map((t) => t.topic),
    file: path.basename(file),
  };

  // Upsert by id
  const existingIdx = index.evaluations.findIndex((e) => e.id === entry.id);
  if (existingIdx >= 0) {
    index.evaluations[existingIdx] = entry;
  } else {
    index.evaluations.unshift(entry);
  }

  const fp = entry.fingerprint;
  if (!index.fingerprints[fp]) {
    index.fingerprints[fp] = [];
  }
  if (!index.fingerprints[fp].includes(entry.id)) {
    index.fingerprints[fp].push(entry.id);
  }

  saveIndex(index, dir);
  return file;
}

export function loadEvaluation(
  id: string,
  root?: string
): EvaluationRecord | null {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);

  // Allow short id prefix match
  let fullId = id;
  if (id.length < 36) {
    const index = loadIndex(dir);
    const matches = index.evaluations.filter(
      (e) => e.id.startsWith(id) || e.id.replace(/-/g, "").startsWith(id)
    );
    if (matches.length === 1) {
      fullId = matches[0].id;
    } else if (matches.length > 1) {
      throw new Error(
        `Ambiguous evaluation id "${id}". Matches: ${matches.map((m) => m.id).join(", ")}`
      );
    }
  }

  const file = evaluationFilePath(dir, fullId);
  if (!fs.existsSync(file)) {
    // Scan evaluations dir for prefix
    const found = findEvaluationByPrefix(dir, id);
    if (!found) return null;
    return found;
  }

  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const parsed = EvaluationRecordSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(
        `Corrupted evaluation file ${file}: ${parsed.error.message}`
      );
    }
    return parsed.data;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(`Corrupted JSON in evaluation file ${file}`);
    }
    throw err;
  }
}

function findEvaluationByPrefix(
  root: string,
  prefix: string
): EvaluationRecord | null {
  const dir = evaluationsDir(root);
  if (!fs.existsSync(dir)) return null;

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  const matches = files.filter(
    (f) =>
      f.startsWith(prefix) ||
      f.replace(/-/g, "").startsWith(prefix.replace(/-/g, ""))
  );

  if (matches.length === 0) return null;
  if (matches.length > 1) {
    throw new Error(
      `Ambiguous evaluation id "${prefix}". Matches: ${matches.join(", ")}`
    );
  }

  const raw = JSON.parse(
    fs.readFileSync(path.join(dir, matches[0]), "utf8")
  ) as unknown;
  const parsed = EvaluationRecordSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Corrupted evaluation: ${matches[0]}`);
  }
  return parsed.data;
}

export function loadAllEvaluations(root?: string): EvaluationRecord[] {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const evalDir = evaluationsDir(dir);

  if (!fs.existsSync(evalDir)) return [];

  const records: EvaluationRecord[] = [];
  const files = fs
    .readdirSync(evalDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  for (const file of files) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(path.join(evalDir, file), "utf8")
      ) as unknown;
      const parsed = EvaluationRecordSchema.safeParse(raw);
      if (parsed.success) {
        records.push(parsed.data);
      }
      // Skip corrupted files silently for aggregation; list separately if needed
    } catch {
      // skip unreadable
    }
  }

  // Newest first
  records.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return records;
}

/**
 * Rebuild index.json from immutable evaluation files.
 * Ensures history / fingerprint lookups work after index loss or process restart.
 */
export function rebuildIndexFromEvaluations(root?: string): EvaluationIndex {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const records = loadAllEvaluations(dir);

  const index = emptyIndex();
  for (const validated of records) {
    const entry: IndexEntry = {
      id: validated.id,
      created_at: validated.created_at,
      title: validated.problem.title,
      difficulty: validated.problem.difficulty,
      language: validated.submission.language,
      overall_score:
        validated.overall.derived_solution_score ??
        validated.overall.solution_score,
      fingerprint: validated.duplicate_analysis.problem_fingerprint,
      topics: validated.topics.map((t) => t.topic),
      file: `${validated.id}.json`,
    };
    index.evaluations.push(entry);
    const fp = entry.fingerprint;
    if (!index.fingerprints[fp]) {
      index.fingerprints[fp] = [];
    }
    if (!index.fingerprints[fp].includes(entry.id)) {
      index.fingerprints[fp].push(entry.id);
    }
  }

  // Newest first
  index.evaluations.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  saveIndex(index, dir);
  return index;
}

export function countPriorFingerprints(
  fingerprint: string,
  root?: string
): { count: number; ids: string[] } {
  let index = loadIndex(root);
  if (
    index.evaluations.length === 0 &&
    countEvalFilesOnDisk(root) > 0
  ) {
    index = rebuildIndexFromEvaluations(root);
  }
  const ids = index.fingerprints[fingerprint] ?? [];
  return { count: ids.length, ids };
}

function countEvalFilesOnDisk(root?: string): number {
  const config = loadConfig(root);
  const dir = ensureStorageDir(config.storage_directory);
  const evalDir = evaluationsDir(dir);
  if (!fs.existsSync(evalDir)) return 0;
  return fs.readdirSync(evalDir).filter((f) => f.endsWith(".json")).length;
}

export function listHistory(root?: string, limit?: number): IndexEntry[] {
  let index = loadIndex(root);
  // Recover if index was lost but evaluation files remain (restart / rebuild safety)
  if (
    index.evaluations.length === 0 &&
    countEvalFilesOnDisk(root) > 0
  ) {
    index = rebuildIndexFromEvaluations(root);
  }
  const sorted = [...index.evaluations].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return limit ? sorted.slice(0, limit) : sorted;
}
