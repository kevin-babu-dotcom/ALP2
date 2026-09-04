import type { EvaluationRecord } from "../schemas/evaluation.js";
import { toDisplayScore } from "../schemas/evaluation.js";
import { TOPIC_CATEGORIES } from "../schemas/taxonomy.js";
import { SCORING_VERSION } from "../schemas/evaluation.js";
import type {
  SkillProfile,
  TopicObservation,
  TopicSkillProfile,
} from "./types.js";
import {
  buildTrendSeries,
  detectTrend,
  effectiveQuestionCount,
  evidenceFactor,
  observationContribution,
  observationEvidenceWeight,
  recencyWeight,
  weightedMasteryMean,
} from "./evidence.js";

export interface AggregationOptions {
  displayScale?: number;
  recencyHalfLifeDays?: number;
  evidenceScale?: number;
  /** Minimum effective evidence to include topic in profile */
  minEvidence?: number;
  now?: Date;
}

function extractObservations(
  evaluations: EvaluationRecord[],
  options: AggregationOptions
): TopicObservation[] {
  const halfLife = options.recencyHalfLifeDays ?? 90;
  const now = options.now ?? new Date();
  const observations: TopicObservation[] = [];

  for (const ev of evaluations) {
    const mult = ev.duplicate_analysis?.evidence_multiplier ?? 1;
    const recency = recencyWeight(ev.created_at, now, halfLife);

    for (const t of ev.topics) {
      const contribution = observationContribution({
        mastery: t.mastery_score,
        relevance: t.relevance_weight,
        difficulty: t.difficulty_weight,
        confidence: t.confidence,
        evidenceMultiplier: mult,
      });

      const evidenceWeight = observationEvidenceWeight({
        relevance: t.relevance_weight,
        difficulty: t.difficulty_weight,
        confidence: t.confidence,
        evidenceMultiplier: mult,
        recencyWeight: recency,
      });

      observations.push({
        evaluationId: ev.id,
        createdAt: ev.created_at,
        topic: t.topic,
        mastery: t.mastery_score,
        relevance: t.relevance_weight,
        difficulty: t.difficulty_weight,
        confidence: t.confidence,
        evidenceMultiplier: mult,
        problemDifficulty: ev.problem.difficulty,
        strengths: t.strengths ?? [],
        mistakes: t.mistakes ?? [],
        contribution,
        evidenceWeight,
      });
    }
  }

  return observations;
}

function aggregateTopic(
  topic: string,
  obs: TopicObservation[],
  options: AggregationOptions
): TopicSkillProfile {
  const scale = options.displayScale ?? 100;
  const evidenceScale = options.evidenceScale ?? 5;

  // Chronological (oldest first) for trends
  const chronological = [...obs].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const weights = obs.map((o) => o.evidenceWeight);
  const effCount = effectiveQuestionCount(weights);
  const eFactor = evidenceFactor(effCount, evidenceScale);

  const rawMastery = weightedMasteryMean(
    obs.map((o) => ({ mastery: o.mastery, weight: o.evidenceWeight }))
  );

  // Displayed score = raw mastery * evidence factor * scale
  const displayed = toDisplayScore(rawMastery * eFactor, scale);

  // Confidence: combination of mean AI confidence and evidence factor
  const meanAiConf =
    obs.reduce((a, o) => a + o.confidence * o.evidenceWeight, 0) /
      (obs.reduce((a, o) => a + o.evidenceWeight, 0) || 1);
  const confidence = Math.min(1, meanAiConf * 0.4 + eFactor * 0.6);

  const avgDifficulty =
    obs.reduce((a, o) => a + o.difficulty * o.evidenceWeight, 0) /
      (obs.reduce((a, o) => a + o.evidenceWeight, 0) || 1);

  // Recent score: last up to 3 observations (by time), weighted
  const recent = chronological.slice(-3);
  const recentRaw = weightedMasteryMean(
    recent.map((o) => ({ mastery: o.mastery, weight: Math.max(0.1, o.evidenceWeight) }))
  );
  const recentScore = toDisplayScore(recentRaw * evidenceFactor(recent.length, evidenceScale), scale);

  const masterySeries = chronological.map((o) => o.mastery);
  const trend = detectTrend(masterySeries);
  const trendSeries = buildTrendSeries(masterySeries, 5, scale);

  // By difficulty
  const byDiff = {
    easy: meanByDifficulty(obs, "easy", scale, evidenceScale),
    medium: meanByDifficulty(obs, "medium", scale, evidenceScale),
    hard: meanByDifficulty(obs, "hard", scale, evidenceScale),
  };

  // Strengths / weak areas from evidence strings
  const strong_areas = topPhrases(obs.flatMap((o) => o.strengths), 5);
  const weak_areas = topPhrases(obs.flatMap((o) => o.mistakes), 5);

  // Unique questions (by evaluation id)
  const uniqueQuestions = new Set(obs.map((o) => o.evaluationId)).size;

  return {
    topic,
    score: displayed,
    confidence,
    questions_attempted: uniqueQuestions,
    effective_question_count: Math.round(effCount * 10) / 10,
    average_difficulty: Math.round(avgDifficulty * 100) / 100,
    recent_score: recentScore,
    trend,
    trend_series: trendSeries,
    raw_mastery_score: Math.round(rawMastery * 1000) / 1000,
    evidence_factor: Math.round(eFactor * 1000) / 1000,
    by_difficulty: byDiff,
    strong_areas,
    weak_areas,
  };
}

function meanByDifficulty(
  obs: TopicObservation[],
  difficulty: string,
  scale: number,
  evidenceScale: number
): number | null {
  const filtered = obs.filter(
    (o) => o.problemDifficulty.toLowerCase() === difficulty
  );
  if (filtered.length === 0) return null;
  const raw = weightedMasteryMean(
    filtered.map((o) => ({ mastery: o.mastery, weight: o.evidenceWeight }))
  );
  const eff = effectiveQuestionCount(filtered.map((o) => o.evidenceWeight));
  return toDisplayScore(raw * evidenceFactor(eff, evidenceScale), scale);
}

function topPhrases(items: string[], n: number): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.trim().toLowerCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([phrase]) => phrase);
}

export function aggregateTopicScores(
  evaluations: EvaluationRecord[],
  options: AggregationOptions = {}
): TopicSkillProfile[] {
  const minEvidence = options.minEvidence ?? 0.05;
  const observations = extractObservations(evaluations, options);

  const byTopic = new Map<string, TopicObservation[]>();
  for (const o of observations) {
    const list = byTopic.get(o.topic) ?? [];
    list.push(o);
    byTopic.set(o.topic, list);
  }

  const profiles: TopicSkillProfile[] = [];
  for (const [topic, obs] of byTopic) {
    const profile = aggregateTopic(topic, obs, options);
    if (profile.effective_question_count >= minEvidence) {
      profiles.push(profile);
    }
  }

  profiles.sort((a, b) => b.score - a.score);
  return profiles;
}

export function buildSkillProfile(
  evaluations: EvaluationRecord[],
  options: AggregationOptions = {}
): SkillProfile {
  const topics = aggregateTopicScores(evaluations, options);
  const categorized = new Set<string>();
  const categories: Record<string, TopicSkillProfile[]> = {};

  for (const [cat, topicList] of Object.entries(TOPIC_CATEGORIES)) {
    const catTopics: TopicSkillProfile[] = [];
    for (const t of topicList) {
      const found = topics.find((p) => p.topic === t);
      if (found) {
        catTopics.push(found);
        categorized.add(t);
      }
    }
    // Sort by score desc within category
    catTopics.sort((a, b) => b.score - a.score);
    if (catTopics.length > 0) {
      categories[cat] = catTopics;
    }
  }

  const uncategorized = topics.filter((t) => !categorized.has(t.topic));

  // Overall: evidence-weighted mean of topic scores (normalized back)
  const scale = options.displayScale ?? 100;
  let overallNum = 0;
  let overallDen = 0;
  let confNum = 0;

  for (const t of topics) {
    const w = t.effective_question_count * t.confidence;
    overallNum += (t.score / scale) * w;
    overallDen += w;
    confNum += t.confidence * t.effective_question_count;
  }

  const overallRaw = overallDen === 0 ? 0 : overallNum / overallDen;
  // Apply mild overall evidence factor based on total evaluations
  const overallEff = evidenceFactor(evaluations.length, options.evidenceScale ?? 5);
  const overall_score =
    Math.round(overallRaw * overallEff * scale * 10) / 10;
  const overall_confidence =
    overallDen === 0
      ? 0
      : Math.min(1, (confNum / (topics.reduce((a, t) => a + t.effective_question_count, 0) || 1)) * overallEff);

  return {
    overall_score,
    overall_confidence: Math.round(overall_confidence * 1000) / 1000,
    total_evaluations: evaluations.length,
    categories,
    uncategorized,
    topics,
    generated_at: new Date().toISOString(),
    scoring_version: SCORING_VERSION,
  };
}

export function getTopicProfile(
  evaluations: EvaluationRecord[],
  topic: string,
  options: AggregationOptions = {}
): TopicSkillProfile | null {
  const normalized = topic.toLowerCase().trim();
  const profiles = aggregateTopicScores(evaluations, options);
  return (
    profiles.find((p) => p.topic === normalized) ??
    profiles.find((p) => p.topic.includes(normalized)) ??
    null
  );
}
