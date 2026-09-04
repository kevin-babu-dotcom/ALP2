import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  initStorage,
  loadConfig,
  setConfigValue,
  saveConfig,
} from "../src/storage/config-store.js";
import {
  saveEvaluation,
  loadEvaluation,
  loadAllEvaluations,
  listHistory,
  countPriorFingerprints,
} from "../src/storage/evaluations.js";
import { makeEvaluation } from "./fixtures.js";
import { v4 as uuid } from "uuid";

describe("storage", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lcs-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("initializes storage layout", () => {
    const { root, created } = initStorage(tmpDir);
    expect(created).toBe(true);
    expect(fs.existsSync(path.join(root, "config.json"))).toBe(true);
    expect(fs.existsSync(path.join(root, "index.json"))).toBe(true);
    expect(fs.existsSync(path.join(root, "evaluations"))).toBe(true);
  });

  it("saves and loads evaluation", () => {
    initStorage(tmpDir);
    const record = makeEvaluation({ id: uuid() });
    // Patch fingerprint for this storage
    record.duplicate_analysis.problem_fingerprint = "fp-test-1";

    saveEvaluation(record, tmpDir);
    const loaded = loadEvaluation(record.id, tmpDir);
    expect(loaded).not.toBeNull();
    expect(loaded!.id).toBe(record.id);
    expect(loaded!.problem.title).toBe("Two Sum");
  });

  it("loads by id prefix", () => {
    initStorage(tmpDir);
    const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const record = makeEvaluation({ id });
    saveEvaluation(record, tmpDir);
    const loaded = loadEvaluation("aaaaaaaa", tmpDir);
    expect(loaded?.id).toBe(id);
  });

  it("tracks fingerprints for duplicates", () => {
    initStorage(tmpDir);
    const r1 = makeEvaluation({ id: uuid() });
    r1.duplicate_analysis.problem_fingerprint = "same-fp";
    const r2 = makeEvaluation({ id: uuid() });
    r2.duplicate_analysis.problem_fingerprint = "same-fp";

    saveEvaluation(r1, tmpDir);
    saveEvaluation(r2, tmpDir);

    const { count, ids } = countPriorFingerprints("same-fp", tmpDir);
    expect(count).toBe(2);
    expect(ids).toHaveLength(2);
  });

  it("lists history newest first", () => {
    initStorage(tmpDir);
    const older = makeEvaluation({
      id: uuid(),
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    const newer = makeEvaluation({
      id: uuid(),
      createdAt: "2024-06-01T00:00:00.000Z",
    });
    saveEvaluation(older, tmpDir);
    saveEvaluation(newer, tmpDir);

    const history = listHistory(tmpDir);
    expect(history[0].id).toBe(newer.id);
  });

  it("skips corrupted JSON when loading all", () => {
    initStorage(tmpDir);
    const good = makeEvaluation({ id: uuid() });
    saveEvaluation(good, tmpDir);

    fs.writeFileSync(
      path.join(tmpDir, "evaluations", "bad.json"),
      "{ not valid json",
      "utf8"
    );

    const all = loadAllEvaluations(tmpDir);
    expect(all.some((e) => e.id === good.id)).toBe(true);
  });

  it("throws on corrupted file when loading by id", () => {
    initStorage(tmpDir);
    const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    fs.writeFileSync(
      path.join(tmpDir, "evaluations", `${id}.json`),
      "{ broken",
      "utf8"
    );
    expect(() => loadEvaluation(id, tmpDir)).toThrow(/Corrupted/);
  });

  it("config set/get works", () => {
    initStorage(tmpDir);
    setConfigValue("model", "gpt-4o-mini", tmpDir);
    const config = loadConfig(tmpDir);
    expect(config.model).toBe("gpt-4o-mini");
  });

  it("rejects unknown config key", () => {
    initStorage(tmpDir);
    expect(() => setConfigValue("nope", "x", tmpDir)).toThrow(/Unknown config/);
  });
});
