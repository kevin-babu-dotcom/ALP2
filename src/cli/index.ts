#!/usr/bin/env node
import { Command } from "commander";
import { runInit } from "../commands/init.js";
import { runEvaluate } from "../commands/evaluate.js";
import { runHistory } from "../commands/history.js";
import { runShow } from "../commands/show.js";
import { runScore } from "../commands/score.js";
import { runTopics } from "../commands/topics.js";
import { runExport } from "../commands/export.js";
import { runConfigGet, runConfigSet } from "../commands/config.js";
import { printError } from "../utils/display.js";

const program = new Command();

program
  .name("leetcode-score")
  .alias("lcs")
  .description(
    "Evaluate LeetCode / problem-solving ability with OpenAI structured analysis"
  )
  .version("1.0.0");

program
  .command("init")
  .description("Initialize local storage (~/.leetcode-score)")
  .option("-d, --dir <path>", "Custom storage directory")
  .action(async (opts) => {
    await runInit(opts);
  });

program
  .command("evaluate")
  .alias("eval")
  .description("Evaluate a problem solution with OpenAI")
  .option("-f, --file <path>", "Path to solution source file")
  .option("-p, --problem <url>", "LeetCode problem URL")
  .option("-t, --title <title>", "Problem title")
  .option("--description <text>", "Problem description")
  .option("--constraints <text>", "Problem constraints")
  .option("-l, --language <lang>", "Programming language")
  .option("--time <minutes>", "Self-reported time in minutes")
  .option("-n, --notes <text>", "Notes / explanation")
  .option("-y, --yes", "Skip optional interactive prompts")
  .action(async (opts) => {
    await runEvaluate(opts);
  });

program
  .command("history")
  .description("List past evaluations")
  .option("--limit <n>", "Max entries to show")
  .action(async (opts) => {
    await runHistory(opts);
  });

program
  .command("show")
  .description("Show a single evaluation by id (prefix allowed)")
  .argument("<evaluation-id>", "Evaluation UUID or prefix")
  .option("--json", "Output raw JSON")
  .option("--full", "Show extended details")
  .action(async (id, opts) => {
    await runShow(id, opts);
  });

program
  .command("score")
  .description("Show aggregated skill scores (or a single topic)")
  .argument("[topic]", "Optional topic slug, e.g. dynamic-programming")
  .action(async (topic?: string) => {
    await runScore(topic);
  });

program
  .command("topics")
  .description("List topics with evidence (or full taxonomy with --all)")
  .option("--all", "List entire supported taxonomy")
  .option("--json", "JSON output")
  .action(async (opts) => {
    await runTopics(opts);
  });

program
  .command("export")
  .description("Export evaluations or skill scores")
  .option("--format <fmt>", "json or csv", "json")
  .option("-o, --output <path>", "Output file path")
  .option("--what <kind>", "evaluations | scores", "evaluations")
  .action(async (opts) => {
    await runExport(opts);
  });

const configCmd = program
  .command("config")
  .description("Get or set configuration");

configCmd
  .command("get")
  .description("Get config value (or all if no key)")
  .argument("[key]", "Config key")
  .action(async (key?: string) => {
    await runConfigGet(key);
  });

configCmd
  .command("set")
  .description("Set a config value")
  .argument("<key>", "Config key")
  .argument("<value>", "Value")
  .action(async (key: string, value: string) => {
    await runConfigSet(key, value);
  });

async function main(): Promise<void> {
  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    printError(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

main();
