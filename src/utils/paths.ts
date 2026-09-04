import os from "node:os";
import path from "node:path";

/** Expand ~ and resolve to absolute path */
export function expandHome(p: string): string {
  if (p.startsWith("~/") || p === "~") {
    return path.join(os.homedir(), p.slice(1) || "");
  }
  if (p.startsWith("~")) {
    // ~user not fully supported; treat as literal relative
    return path.resolve(p);
  }
  return path.resolve(p);
}

export function storageRoot(configured?: string): string {
  const raw = configured ?? process.env.LEETCODE_SCORE_DIR ?? "~/.leetcode-score";
  return expandHome(raw);
}

export function evaluationsDir(root: string): string {
  return path.join(root, "evaluations");
}

export function configPath(root: string): string {
  return path.join(root, "config.json");
}

export function indexPath(root: string): string {
  return path.join(root, "index.json");
}

export function evaluationFilePath(root: string, id: string): string {
  return path.join(evaluationsDir(root), `${id}.json`);
}
