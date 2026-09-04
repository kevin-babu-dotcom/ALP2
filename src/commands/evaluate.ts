import ora from "ora";
import { evaluateSubmission } from "../ai/evaluator.js";
import { loadConfig, initStorage } from "../storage/config-store.js";
import { saveEvaluation } from "../storage/evaluations.js";
import { printEvaluationSummary, printError } from "../utils/display.js";
import {
  COMMON_LANGUAGES,
  detectLanguageFromExt,
  promptNumber,
  promptSelect,
  promptText,
  readFileOrThrow,
  readMultiline,
} from "../utils/interactive.js";
import type { SubmissionInput } from "../scoring/derived.js";
import { MissingApiKeyError } from "../ai/client.js";
import { extractLeetCodeSlug } from "../utils/fingerprint.js";

export interface EvaluateCliOptions {
  file?: string;
  problem?: string;
  title?: string;
  description?: string;
  constraints?: string;
  language?: string;
  time?: string;
  notes?: string;
  code?: string;
  yes?: boolean;
}

export async function runEvaluate(options: EvaluateCliOptions): Promise<void> {
  initStorage();
  const config = loadConfig();

  try {
    const submission = await collectSubmission(options);

    const spinner = ora("Analyzing solution...").start();
    try {
      const record = await evaluateSubmission({ config, submission });
      spinner.succeed("Analysis complete");

      saveEvaluation(record, config.storage_directory);
      printEvaluationSummary(record, config.display_scale);
    } catch (err) {
      spinner.fail("Analysis failed");
      throw err;
    }
  } catch (err) {
    if (err instanceof MissingApiKeyError) {
      printError(err.message);
      process.exitCode = 1;
      return;
    }
    if (err instanceof Error && err.message === "Cancelled") {
      console.log("Cancelled.");
      return;
    }
    throw err;
  }
}

async function collectSubmission(
  options: EvaluateCliOptions
): Promise<SubmissionInput> {
  let title = options.title ?? "";
  let url = options.problem ?? "";
  let description = options.description ?? "";
  let constraints = options.constraints ?? "";
  let language = options.language ?? "";
  let code = options.code ?? "";
  let notes = options.notes ?? "";
  let timeMinutes: number | null =
    options.time !== undefined && options.time !== ""
      ? Number(options.time)
      : null;

  if (options.file) {
    code = readFileOrThrow(options.file);
    if (!language) {
      language = detectLanguageFromExt(options.file) ?? "";
    }
  }

  // Interactive fill for missing fields
  const interactive = process.stdin.isTTY && !options.yes;

  if (!url && interactive) {
    url = await promptText("Problem URL", { required: false });
  }

  if (url && !title) {
    const slug = extractLeetCodeSlug(url);
    if (slug) {
      title = slug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }
  }

  if (!title && interactive) {
    title = await promptText("Problem title", { required: true });
  } else if (!title) {
    title = "Untitled Problem";
  }

  if (!description && interactive) {
    description = await promptText("Problem description (or leave empty)", {
      required: false,
    });
  }

  if (!constraints && interactive) {
    constraints = await promptText("Constraints (or leave empty)", {
      required: false,
    });
  }

  if (!language && interactive) {
    language = await promptSelect("Language", COMMON_LANGUAGES, 0);
  } else if (!language) {
    language = "python";
  }

  if (!code) {
    if (interactive) {
      code = await readMultiline("Paste solution. Finish with Ctrl+D:");
    } else {
      throw new Error(
        "No solution code provided. Use --file, pipe stdin, or run interactively."
      );
    }
  }

  if (timeMinutes === null && interactive && !options.yes) {
    timeMinutes = await promptNumber("Self-reported time (minutes)");
  }

  if (!notes && interactive && !options.yes) {
    notes = await promptText("Notes / explanation (optional)", {
      required: false,
    });
  }

  if (!code.trim()) {
    throw new Error("Solution code is empty.");
  }

  if (timeMinutes !== null && Number.isNaN(timeMinutes)) {
    throw new Error("--time must be a non-negative number");
  }

  return {
    title,
    url: url || null,
    description,
    constraints,
    language: language.toLowerCase(),
    code,
    self_reported_time_minutes: timeMinutes,
    notes: notes || null,
  };
}
