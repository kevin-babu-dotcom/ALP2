import { topicDisplayName } from "../schemas/taxonomy.js";
import { toDisplayScore } from "../schemas/evaluation.js";

export function padLabel(label: string, width: number): string {
  if (label.length >= width) return label;
  return label + " ".repeat(width - label.length);
}

export function formatScore(normalized: number, scale = 100, decimals = 1): string {
  const v = toDisplayScore(normalized, scale);
  return decimals === 0 ? String(Math.round(v)) : v.toFixed(decimals);
}

export function formatPercent(normalized: number, decimals = 0): string {
  const pct = normalized * 100;
  return `${decimals === 0 ? Math.round(pct) : pct.toFixed(decimals)}%`;
}

export function formatTopic(topic: string): string {
  return topicDisplayName(topic);
}

export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + "…";
}

export function divider(char = "─", width = 28): string {
  return char.repeat(width);
}

export function humanizeId(id: string): string {
  // Show short prefix of UUID for terminal friendliness
  return id.replace(/-/g, "").slice(0, 12);
}
