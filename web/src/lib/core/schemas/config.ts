import { z } from "zod";

export const AppConfigSchema = z.object({
  model: z.string().default("gpt-4o"),
  temperature: z.number().min(0).max(2).default(0),
  storage_directory: z.string().default("~/.leetcode-score"),
  display_scale: z.number().positive().default(100),
  /** Half-life in days for recency weighting */
  recency_half_life_days: z.number().positive().default(90),
  /** Characteristic evidence count for evidence_factor saturation */
  evidence_scale: z.number().positive().default(5),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

export const DEFAULT_CONFIG: AppConfig = {
  model: "gpt-4o",
  temperature: 0,
  storage_directory: "~/.leetcode-score",
  display_scale: 100,
  recency_half_life_days: 90,
  evidence_scale: 5,
};

export const IndexEntrySchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  title: z.string(),
  difficulty: z.string(),
  language: z.string(),
  overall_score: z.number(),
  fingerprint: z.string(),
  topics: z.array(z.string()),
  file: z.string(),
});

export type IndexEntry = z.infer<typeof IndexEntrySchema>;

export const IndexSchema = z.object({
  version: z.number().int().default(1),
  updated_at: z.string(),
  evaluations: z.array(IndexEntrySchema),
  fingerprints: z.record(z.string(), z.array(z.string())).default({}),
});

export type EvaluationIndex = z.infer<typeof IndexSchema>;
