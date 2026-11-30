/**
 * Normalize complexity notation for comparison.
 * Handles O(n) vs O(N), whitespace, ×/· vs *, log n vs logn, etc.
 */
export function normalizeComplexity(expr: string | null | undefined): string | null {
  if (expr == null) return null;
  let s = expr.trim();
  if (!s) return null;

  s = s
    .replace(/\s+/g, "")
    .replace(/×/g, "*")
    .replace(/·/g, "*")
    .replace(/−/g, "-")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .toLowerCase();

  // Ensure O( form
  if (!s.startsWith("o(") && /^[a-z0-9^*+]+$/i.test(s)) {
    s = `o(${s})`;
  }

  // Normalize log variants: logn, log(n), ln(n) → logn inside
  s = s
    .replace(/log\(([^)]+)\)/g, "log$1")
    .replace(/ln\(([^)]+)\)/g, "log$1")
    .replace(/lg\(([^)]+)\)/g, "log$1");

  return s;
}

/** True if actual matches any of the expected forms (normalized). */
export function complexityMatches(
  actual: string | null | undefined,
  expected: string[]
): boolean {
  const a = normalizeComplexity(actual);
  if (!a) return false;
  return expected.some((e) => normalizeComplexity(e) === a);
}
