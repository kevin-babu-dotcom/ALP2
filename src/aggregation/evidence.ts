/**
 * Evidence / confidence scaling for topic scores.
 *
 * Prevents a single easy problem from yielding a perfect displayed score.
 */

/** evidence_factor = 1 - exp(-effective_question_count / scale) */
export function evidenceFactor(
  effectiveQuestionCount: number,
  scale = 5
): number {
  if (effectiveQuestionCount <= 0) return 0;
  return 1 - Math.exp(-effectiveQuestionCount / scale);
}

/**
 * Per-observation evidence weight:
 * relevance × difficulty × confidence × duplicate_multiplier × recency
 */
export function observationEvidenceWeight(params: {
  relevance: number;
  difficulty: number;
  confidence: number;
  evidenceMultiplier: number;
  recencyWeight: number;
}): number {
  return (
    params.relevance *
    params.difficulty *
    params.confidence *
    params.evidenceMultiplier *
    params.recencyWeight
  );
}

/**
 * Contribution of a single observation toward raw mastery estimate.
 * mastery × evidence weight (without recency double-count if already in weight)
 */
export function observationContribution(params: {
  mastery: number;
  relevance: number;
  difficulty: number;
  confidence: number;
  evidenceMultiplier: number;
}): number {
  return (
    params.mastery *
    params.relevance *
    params.difficulty *
    params.confidence *
    params.evidenceMultiplier
  );
}

/**
 * Exponential recency weight: half-life in days.
 * weight = 0.5 ^ (ageDays / halfLife)
 */
export function recencyWeight(
  createdAt: string | Date,
  now: Date = new Date(),
  halfLifeDays = 90
): number {
  const t =
    typeof createdAt === "string" ? new Date(createdAt).getTime() : createdAt.getTime();
  const ageMs = Math.max(0, now.getTime() - t);
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  if (halfLifeDays <= 0) return 1;
  return Math.pow(0.5, ageDays / halfLifeDays);
}

/**
 * Bayesian-style weighted mean of mastery observations.
 * Falls back to 0 when no evidence.
 */
export function weightedMasteryMean(
  items: Array<{ mastery: number; weight: number }>
): number {
  let num = 0;
  let den = 0;
  for (const item of items) {
    if (item.weight <= 0) continue;
    num += item.mastery * item.weight;
    den += item.weight;
  }
  return den === 0 ? 0 : num / den;
}

/**
 * Effective question count: sum of evidence weights (capped contributions).
 * Each observation contributes at most 1 effective unit.
 */
export function effectiveQuestionCount(
  evidenceWeights: number[]
): number {
  return evidenceWeights.reduce((acc, w) => acc + Math.min(1, Math.max(0, w)), 0);
}

/**
 * Detect trend from a chronological series of mastery scores (oldest → newest).
 */
export function detectTrend(
  series: number[],
  minPoints = 3
): "improving" | "stable" | "declining" | "insufficient-data" {
  if (series.length < minPoints) return "insufficient-data";

  // Compare average of last third vs first third
  const n = series.length;
  const third = Math.max(1, Math.floor(n / 3));
  const early =
    series.slice(0, third).reduce((a, b) => a + b, 0) / third;
  const late =
    series.slice(-third).reduce((a, b) => a + b, 0) / third;
  const delta = late - early;

  if (delta > 0.05) return "improving";
  if (delta < -0.05) return "declining";
  return "stable";
}

/**
 * Build a short trend series (display scores 0–100) for UI.
 * Uses rolling windows if many observations.
 */
export function buildTrendSeries(
  masteriesChronological: number[],
  maxPoints = 5,
  scale = 100
): number[] {
  if (masteriesChronological.length === 0) return [];
  if (masteriesChronological.length <= maxPoints) {
    return masteriesChronological.map((m) => Math.round(m * scale * 10) / 10);
  }

  const bucketSize = Math.ceil(masteriesChronological.length / maxPoints);
  const series: number[] = [];
  for (let i = 0; i < masteriesChronological.length; i += bucketSize) {
    const chunk = masteriesChronological.slice(i, i + bucketSize);
    const avg = chunk.reduce((a, b) => a + b, 0) / chunk.length;
    series.push(Math.round(avg * scale * 10) / 10);
  }
  return series.slice(-maxPoints);
}
