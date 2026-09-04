import { createHash } from "node:crypto";

/**
 * Normalize problem text for fingerprinting: lowercase, strip URLs/noise,
 * collapse whitespace, remove punctuation that doesn't affect identity.
 */
export function normalizeProblemText(input: {
  title?: string | null;
  url?: string | null;
  description?: string | null;
  constraints?: string | null;
}): string {
  const parts: string[] = [];

  if (input.title) parts.push(input.title);
  if (input.url) {
    // Extract slug from common LeetCode URL patterns
    const slug = extractLeetCodeSlug(input.url);
    if (slug) parts.push(slug);
    else parts.push(input.url);
  }
  if (input.description) parts.push(input.description);
  if (input.constraints) parts.push(input.constraints);

  return parts
    .join("\n")
    .toLowerCase()
    .replace(/https?:\/\/[^\s]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractLeetCodeSlug(url: string): string | null {
  try {
    const u = new URL(url);
    const match = u.pathname.match(/\/problems\/([^/]+)/);
    return match?.[1] ?? null;
  } catch {
    const match = url.match(/problems\/([^/?#]+)/);
    return match?.[1] ?? null;
  }
}

/** Stable SHA-256 fingerprint of a normalized problem */
export function problemFingerprint(input: {
  title?: string | null;
  url?: string | null;
  description?: string | null;
  constraints?: string | null;
}): string {
  const normalized = normalizeProblemText(input);
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

/**
 * Simple token Jaccard similarity for near-duplicate detection.
 * Returns 0–1.
 */
export function textSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(" ").filter((t) => t.length > 2));
  const tokensB = new Set(b.split(" ").filter((t) => t.length > 2));
  if (tokensA.size === 0 && tokensB.size === 0) return 1;
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Evidence multiplier for repeated submissions of the same/similar problem.
 * First attempt: 1.0, second: 0.25, third+: 0.1
 */
export function duplicateEvidenceMultiplier(priorAttemptCount: number): number {
  if (priorAttemptCount <= 0) return 1;
  if (priorAttemptCount === 1) return 0.25;
  return 0.1;
}
