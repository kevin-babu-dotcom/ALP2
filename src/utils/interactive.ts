import fs from "node:fs";
import readline from "node:readline";
import prompts from "prompts";

export async function promptText(
  message: string,
  options?: { initial?: string; required?: boolean }
): Promise<string> {
  const res = await prompts({
    type: "text",
    name: "value",
    message,
    initial: options?.initial,
    validate: (v: string) => {
      if (options?.required !== false && !String(v ?? "").trim()) {
        return "Required";
      }
      return true;
    },
  });
  if (res.value === undefined) {
    throw new Error("Cancelled");
  }
  return String(res.value).trim();
}

export async function promptSelect(
  message: string,
  choices: string[],
  initial = 0
): Promise<string> {
  const res = await prompts({
    type: "select",
    name: "value",
    message,
    choices: choices.map((c) => ({ title: c, value: c })),
    initial,
  });
  if (res.value === undefined) {
    throw new Error("Cancelled");
  }
  return res.value as string;
}

export async function promptNumber(message: string): Promise<number | null> {
  const res = await prompts({
    type: "text",
    name: "value",
    message: message + " (optional, press Enter to skip)",
  });
  if (res.value === undefined) {
    throw new Error("Cancelled");
  }
  const s = String(res.value).trim();
  if (!s) return null;
  const n = Number(s);
  if (Number.isNaN(n) || n < 0) {
    throw new Error("Expected a non-negative number");
  }
  return n;
}

/** Read multiline code from stdin until EOF (Ctrl+D) */
export async function readMultiline(
  header = "Paste solution. Finish with Ctrl+D:"
): Promise<string> {
  console.log(header);
  console.log();

  // If stdin is not a TTY, read all of it
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  return new Promise((resolve, reject) => {
    const lines: string[] = [];
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    process.stdout.write("> ");

    rl.on("line", (line) => {
      lines.push(line);
      process.stdout.write("> ");
    });

    rl.on("close", () => {
      console.log();
      resolve(lines.join("\n"));
    });

    rl.on("SIGINT", () => {
      rl.close();
      reject(new Error("Cancelled"));
    });
  });
}

export function readFileOrThrow(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  return fs.readFileSync(filePath, "utf8");
}

export function detectLanguageFromExt(filePath: string): string | null {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    py: "python",
    js: "javascript",
    ts: "typescript",
    java: "java",
    cpp: "cpp",
    cc: "cpp",
    cxx: "cpp",
    c: "c",
    go: "go",
    rs: "rust",
    rb: "ruby",
    kt: "kotlin",
    swift: "swift",
    cs: "csharp",
    php: "php",
    scala: "scala",
    sql: "sql",
  };
  return ext ? map[ext] ?? null : null;
}

export const COMMON_LANGUAGES = [
  "python",
  "javascript",
  "typescript",
  "java",
  "cpp",
  "c",
  "go",
  "rust",
  "csharp",
  "kotlin",
  "swift",
  "ruby",
  "sql",
];
