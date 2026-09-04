import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateSubmission } from "../../src/ai/evaluator.js";
import { DEFAULT_CONFIG, type AppConfig } from "../../src/schemas/config.js";
import { EvaluationRecordSchema } from "../../src/schemas/evaluation.js";
import {
  buildSkillProfile,
  getTopicProfile,
} from "../../src/aggregation/topic-scores.js";
import { initStorage, loadConfig } from "../../src/storage/config-store.js";
import {
  loadAllEvaluations,
  listHistory,
  saveEvaluation,
} from "../../src/storage/evaluations.js";
import {
  DUPLICATE_TWO_SUM,
  LIFECYCLE_QUESTIONS,
  type LifecycleQuestion,
} from "../fixtures/lifecycle/questions.js";
import {
  assertDisplayScores,
  assertDuplicateDownweighted,
  assertDpEvidenceGrowth,
  assertEvaluationCount,
  assertFixtureExpectations,
  assertFreshProfile,
  assertHashesEqual,
  assertIrrelevantTopicsStable,
  assertProfilesEqual,
  assertRecordValid,
  assertTopicIncreased,
  assertUniqueIds,
  hashEvaluationFiles,
  snapshotFromProfile,
} from "./assertions.js";
import {
  LifecycleFailure,
  printEvaluationResult,
  printEvolution,
  printFailure,
  printFinalProfile,
  printProfileAfter,
  printQuestionHeader,
  printStart,
  printSuccess,
  printTopicEvolution,
  assertTopicDetail,
} from "./reporter.js";
import type { ScoreSnapshot } from "./types.js";
import type { EvaluationRecord } from "../../src/schemas/evaluation.js";
import type { SkillProfile } from "../../src/aggregation/types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");

export type LifecycleResult = {
  passed: boolean;
  durationMs: number;
  overall: number;
  confidence: number;
  evaluations: number;
  unique: number;
  error?: LifecycleFailure;
};

export function aiMode(): "mock" | "openai" {
  // Only explicit "openai" enables live API — everything else is mock (CI default).
  const mode = (process.env.LCS_AI_MODE ?? "mock").toLowerCase().trim();
  return mode === "openai" ? "openai" : "mock";
}

function makeConfig(storageDir: string): AppConfig {
  return {
    ...DEFAULT_CONFIG,
    storage_directory: storageDir,
    model: process.env.LCS_TEST_MODEL ?? DEFAULT_CONFIG.model,
    temperature: 0,
  };
}

async function runEvaluation(
  q: LifecycleQuestion,
  config: AppConfig,
  codeOverride?: string
): Promise<EvaluationRecord> {
  const submission = {
    title: q.title,
    url: q.url,
    description: q.description,
    constraints: q.constraints,
    language: q.language,
    code: codeOverride ?? q.code,
  };

  if (aiMode() === "openai") {
    return evaluateSubmission({ config, submission });
  }

  return evaluateSubmission({
    config,
    submission,
    mockAiOutput: q.ai,
  });
}

function loadDiskRecord(storageDir: string, id: string): EvaluationRecord {
  const file = path.join(storageDir, "evaluations", `${id}.json`);
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
  const parsed = EvaluationRecordSchema.safeParse(raw);
  if (!parsed.success) {
    throw new LifecycleFailure({
      stage: "disk-validation",
      message: `Stored JSON failed schema: ${parsed.error.message}`,
      evaluationId: id,
    });
  }
  return parsed.data;
}

function countEvalFiles(storageDir: string): number {
  const dir = path.join(storageDir, "evaluations");
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).length;
}

function runCli(
  args: string[],
  storageDir: string
): { status: number; stdout: string; stderr: string } {
  const cli = path.join(PROJECT_ROOT, "dist/cli/index.js");
  if (!fs.existsSync(cli)) {
    // Build if needed
    const build = spawnSync("npm", ["run", "build"], {
      cwd: PROJECT_ROOT,
      encoding: "utf8",
    });
    if (build.status !== 0) {
      throw new LifecycleFailure({
        stage: "cli",
        message: `Build failed: ${build.stderr}`,
      });
    }
  }

  const result = spawnSync("node", [cli, ...args], {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    env: {
      ...process.env,
      LEETCODE_SCORE_DIR: storageDir,
      // Force non-interactive
      FORCE_COLOR: "0",
    },
  });

  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export async function runLifecycle(): Promise<LifecycleResult> {
  const started = Date.now();
  const storageDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "leetcode-score-test-")
  );

  const snapshots: ScoreSnapshot[] = [];
  const evaluationIds: string[] = [];
  let firstTwoSumEvidenceWeight = 0;

  const mode = aiMode();

  try {
    printStart();
    if (mode === "openai") {
      console.log("AI mode: openai  ⚠ LIVE API — ~21 sequential calls, 5–15+ min, costs credits");
      console.log("          Prefer: npm run test:lifecycle  (mock, ~1s, free)");
    } else {
      console.log("AI mode: mock  (deterministic fixtures, free)");
    }
    console.log();
    initStorage(storageDir);
    const config = makeConfig(storageDir);

    // Fresh profile
    {
      const evals = loadAllEvaluations(storageDir);
      const profile = buildSkillProfile(evals, { displayScale: 100 });
      assertFreshProfile({
        evaluationCount: evals.length,
        topicCount: profile.topics.length,
        overall: profile.overall_score,
      });
    }

    const questions = LIFECYCLE_QUESTIONS;
    const totalMain = questions.length;
    let prevProfile: SkillProfile = buildSkillProfile([], { displayScale: 100 });
    let prevSnapshot: ScoreSnapshot | null = null;

    // ── Main question loop ─────────────────────────────────────────────
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const questionNumber = i + 1;
      const ctx = {
        questionNumber,
        total: totalMain + 1, // +1 for duplicate at end
        problem: q.title,
      };

      printQuestionHeader(q, questionNumber, totalMain + 1);

      const beforeCount = countEvalFiles(storageDir);
      const beforeProfile = buildSkillProfile(
        loadAllEvaluations(storageDir),
        { displayScale: 100 }
      );

      // Evaluate via production pipeline
      let record: EvaluationRecord;
      try {
        record = await runEvaluation(q, config);
      } catch (err) {
        throw new LifecycleFailure({
          ...ctx,
          stage: "evaluation",
          message: err instanceof Error ? err.message : String(err),
        });
      }

      // Persist via production storage
      saveEvaluation(record, storageDir);

      const afterCount = countEvalFiles(storageDir);
      assertEvaluationCount(beforeCount, afterCount, questionNumber, ctx);

      // Read back from disk and validate
      const diskRecord = loadDiskRecord(storageDir, record.id);
      assertRecordValid(diskRecord, ctx);
      assertFixtureExpectations(q, diskRecord, ctx, mode);

      evaluationIds.push(diskRecord.id);
      printEvaluationResult(diskRecord);

      // Capture first Two Sum contribution for duplicate comparison
      if (q.slug === "two-sum" && questionNumber === 1) {
        const contrib = diskRecord.derived?.contribution_by_topic ?? [];
        firstTwoSumEvidenceWeight = contrib.reduce(
          (a, c) => a + c.evidence_weight,
          0
        );
      }

      // Aggregate = lcs score
      const evals = loadAllEvaluations(storageDir);
      const profile = buildSkillProfile(evals, { displayScale: 100 });
      assertDisplayScores(profile);

      // Determinism: run twice
      const profile2 = buildSkillProfile(evals, { displayScale: 100 });
      assertProfilesEqual(profile, profile2, "aggregation-determinism");

      printProfileAfter(questionNumber, profile, prevSnapshot);

      // Topic relevance: irrelevant topics must not gain question attempts
      assertIrrelevantTopicsStable(
        beforeProfile,
        profile,
        q.irrelevantTopics,
        diskRecord.topics.map((t) => t.topic),
        ctx
      );

      // Score direction checks for key questions
      if (q.slug === "two-sum" && questionNumber === 1) {
        assertTopicIncreased(beforeProfile, profile, "arrays", ctx);
        assertTopicIncreased(beforeProfile, profile, "hash-table", ctx);
      }
      if (q.slug === "coin-change") {
        assertTopicIncreased(
          beforeProfile,
          profile,
          "dynamic-programming",
          ctx
        );
      }
      if (q.slug === "valid-parentheses") {
        assertTopicIncreased(beforeProfile, profile, "stack", ctx);
      }

      // Bad solution still provides evidence (strict only under mock AI)
      if (q.quality === "incorrect" && mode === "mock") {
        const hasTopicEvidence = diskRecord.topics.some(
          (t) => t.relevance_weight > 0.5 && t.mastery_score < 0.6
        );
        if (!hasTopicEvidence) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "failure-evidence",
            message:
              "Incorrect solution should still produce topic evidence with limited mastery",
            evaluationId: diskRecord.id,
          });
        }
        if (diskRecord.analysis.correctness.score >= 0.5) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "failure-evidence",
            message: "Incorrect solution correctness should be low",
            expected: "< 0.5",
            actual: diskRecord.analysis.correctness.score,
            evaluationId: diskRecord.id,
          });
        }
      }

      // Brute force distinction (strict only under mock AI)
      if (q.quality === "bruteforce" && mode === "mock") {
        if (
          diskRecord.analysis.correctness.score >
          diskRecord.analysis.time_efficiency.score + 0.2
        ) {
          // good
        } else if (diskRecord.analysis.time_efficiency.score > 0.5) {
          throw new LifecycleFailure({
            ...ctx,
            stage: "bruteforce-distinction",
            message: "Brute force should not score high on time efficiency",
            actual: diskRecord.analysis.time_efficiency.score,
            evaluationId: diskRecord.id,
          });
        }
      }

      const snap = snapshotFromProfile(questionNumber, diskRecord.id, profile);
      snapshots.push(snap);
      prevProfile = profile;
      prevSnapshot = snap;
    }

    // ── Duplicate Two Sum ──────────────────────────────────────────────
    {
      const q = DUPLICATE_TWO_SUM;
      const questionNumber = totalMain + 1;
      const ctx = {
        questionNumber,
        total: totalMain + 1,
        problem: `${q.title} (duplicate)`,
      };

      printQuestionHeader(
        { ...q, title: `${q.title} (duplicate resubmit)` },
        questionNumber,
        totalMain + 1
      );

      const beforeCount = countEvalFiles(storageDir);
      const beforeProfile = buildSkillProfile(loadAllEvaluations(storageDir), {
        displayScale: 100,
      });

      const record = await runEvaluation(
        q,
        config,
        q.duplicateCode ?? q.code
      );
      saveEvaluation(record, storageDir);

      const afterCount = countEvalFiles(storageDir);
      assertEvaluationCount(beforeCount, afterCount, questionNumber, ctx);

      const diskRecord = loadDiskRecord(storageDir, record.id);
      assertRecordValid(diskRecord, ctx);
      assertDuplicateDownweighted(diskRecord);

      const dupWeight = (diskRecord.derived?.contribution_by_topic ?? []).reduce(
        (a, c) => a + c.evidence_weight,
        0
      );
      if (firstTwoSumEvidenceWeight > 0 && dupWeight > firstTwoSumEvidenceWeight * 0.4) {
        throw new LifecycleFailure({
          ...ctx,
          stage: "duplicate",
          message: "Duplicate contribution should be substantially less than first",
          expected: `<= ${firstTwoSumEvidenceWeight * 0.4}`,
          actual: dupWeight,
          evaluationId: diskRecord.id,
        });
      }

      evaluationIds.push(diskRecord.id);
      printEvaluationResult(diskRecord);

      const profile = buildSkillProfile(loadAllEvaluations(storageDir), {
        displayScale: 100,
      });
      printProfileAfter(questionNumber, profile, prevSnapshot);
      snapshots.push(
        snapshotFromProfile(questionNumber, diskRecord.id, profile)
      );
      prevProfile = profile;
    }

    assertUniqueIds(evaluationIds);

    // ── Evidence accumulation (DP) ─────────────────────────────────────
    assertDpEvidenceGrowth(snapshots);

    // ── Immutability ───────────────────────────────────────────────────
    const evalDir = path.join(storageDir, "evaluations");
    const hashesBefore = hashEvaluationFiles(evalDir);

    const allEvals = loadAllEvaluations(storageDir);
    const finalProfile = buildSkillProfile(allEvals, { displayScale: 100 });
    const finalProfileAgain = buildSkillProfile(allEvals, { displayScale: 100 });
    assertProfilesEqual(finalProfile, finalProfileAgain, "aggregation-twice");

    // Topic-specific score
    const dpDetail = getTopicProfile(allEvals, "dynamic-programming", {
      displayScale: 100,
    });
    assertTopicDetail(dpDetail, "dynamic-programming");

    // Export via library path (also CLI later)
    const exportPath = path.join(storageDir, "export-evaluations.json");
    fs.writeFileSync(exportPath, JSON.stringify(allEvals, null, 2));
    const exported = JSON.parse(fs.readFileSync(exportPath, "utf8")) as unknown;
    if (!Array.isArray(exported) || exported.length !== allEvals.length) {
      throw new LifecycleFailure({
        stage: "export",
        message: "Exported evaluations count mismatch",
        expected: allEvals.length,
        actual: Array.isArray(exported) ? exported.length : typeof exported,
      });
    }

    const hashesAfterScoring = hashEvaluationFiles(evalDir);
    assertHashesEqual(hashesBefore, hashesAfterScoring);

    // ── Rebuild from evaluations only ──────────────────────────────────
    // Wipe index metadata; keep only evaluations/*.json (canonical store)
    const indexPath = path.join(storageDir, "index.json");
    fs.writeFileSync(
      indexPath,
      JSON.stringify(
        {
          version: 1,
          updated_at: new Date().toISOString(),
          evaluations: [],
          fingerprints: {},
        },
        null,
        2
      )
    );

    const rebuiltEvals = loadAllEvaluations(storageDir);
    if (rebuiltEvals.length !== allEvals.length) {
      throw new LifecycleFailure({
        stage: "rebuild",
        message: "Rebuild lost evaluations",
        expected: allEvals.length,
        actual: rebuiltEvals.length,
      });
    }
    const rebuiltProfile = buildSkillProfile(rebuiltEvals, { displayScale: 100 });
    assertProfilesEqual(finalProfile, rebuiltProfile, "rebuild");

    // Immutability still holds (scoring never mutates evaluation JSON)
    assertHashesEqual(hashesBefore, hashEvaluationFiles(evalDir));

    // ── Restart simulation: new config load, no in-memory state ────────
    // History/index must recover from evaluation files alone
    const restartConfig = loadConfig(storageDir);
    const restartEvals = loadAllEvaluations(restartConfig.storage_directory);
    const restartProfile = buildSkillProfile(restartEvals, { displayScale: 100 });
    assertProfilesEqual(finalProfile, restartProfile, "restart");

    const history = listHistory(storageDir);
    if (history.length !== evaluationIds.length) {
      throw new LifecycleFailure({
        stage: "history",
        message: "History count mismatch after restart (index recovery failed)",
        expected: evaluationIds.length,
        actual: history.length,
      });
    }

    // ── Real CLI smoke tests ───────────────────────────────────────────

    const cliHistory = runCli(["history"], storageDir);
    if (cliHistory.status !== 0) {
      throw new LifecycleFailure({
        stage: "cli-history",
        message: `lcs history failed: ${cliHistory.stderr}`,
        actual: cliHistory.status,
      });
    }
    if (!cliHistory.stdout.includes("Two Sum")) {
      throw new LifecycleFailure({
        stage: "cli-history",
        message: "history stdout missing expected problem title",
        expected: "Two Sum",
        actual: cliHistory.stdout.slice(0, 200),
      });
    }

    const cliScore = runCli(["score"], storageDir);
    if (cliScore.status !== 0) {
      throw new LifecycleFailure({
        stage: "cli-score",
        message: `lcs score failed: ${cliScore.stderr}`,
        actual: cliScore.status,
      });
    }
    if (!/Overall/i.test(cliScore.stdout)) {
      throw new LifecycleFailure({
        stage: "cli-score",
        message: "score stdout missing Overall",
        actual: cliScore.stdout.slice(0, 300),
      });
    }

    const cliScoreTopic = runCli(["score", "arrays"], storageDir);
    if (cliScoreTopic.status !== 0) {
      throw new LifecycleFailure({
        stage: "cli-score-topic",
        message: `lcs score arrays failed: ${cliScoreTopic.stderr}`,
      });
    }

    const exportOut = path.join(storageDir, "cli-export.json");
    const cliExport = runCli(
      ["export", "--format", "json", "--output", exportOut],
      storageDir
    );
    if (cliExport.status !== 0) {
      throw new LifecycleFailure({
        stage: "cli-export",
        message: `lcs export failed: ${cliExport.stderr}`,
      });
    }
    if (!fs.existsSync(exportOut)) {
      throw new LifecycleFailure({
        stage: "cli-export",
        message: "Export file not created",
        expected: exportOut,
      });
    }
    const cliExported = JSON.parse(fs.readFileSync(exportOut, "utf8")) as unknown;
    if (!Array.isArray(cliExported)) {
      throw new LifecycleFailure({
        stage: "cli-export",
        message: "Exported JSON is not an array",
      });
    }

    // Final report
    printFinalProfile(finalProfile, {
      totalEvals: evaluationIds.length,
      uniqueProblems: new Set(
        allEvals.map((e) => e.duplicate_analysis.problem_fingerprint)
      ).size,
    });

    printEvolution(snapshots);
    console.log("Topic Evolution");
    console.log();
    for (const topic of [
      "arrays",
      "hash-table",
      "dynamic-programming",
      "binary-search",
      "graph",
    ]) {
      printTopicEvolution(snapshots, topic);
    }

    const durationMs = Date.now() - started;
    const unique = new Set(
      allEvals.map((e) => e.duplicate_analysis.problem_fingerprint)
    ).size;

    printSuccess({
      questions: totalMain + 1,
      evaluations: evaluationIds.length,
      unique,
      overall: finalProfile.overall_score,
      confidence: finalProfile.overall_confidence,
      durationMs,
    });

    return {
      passed: true,
      durationMs,
      overall: finalProfile.overall_score,
      confidence: finalProfile.overall_confidence,
      evaluations: evaluationIds.length,
      unique,
    };
  } catch (err) {
    const failure =
      err instanceof LifecycleFailure
        ? err
        : new LifecycleFailure({
            stage: "unknown",
            message: err instanceof Error ? err.message : String(err),
          });
    printFailure(failure);
    return {
      passed: false,
      durationMs: Date.now() - started,
      overall: 0,
      confidence: 0,
      evaluations: evaluationIds.length,
      unique: 0,
      error: failure,
    };
  } finally {
    // Always clean temp storage
    try {
      fs.rmSync(storageDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}
