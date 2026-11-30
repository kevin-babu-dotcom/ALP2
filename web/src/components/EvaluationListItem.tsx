import Link from "next/link";
import type { EvaluationListItem as EvaluationListItemData } from "@/lib/storage/supabase-storage";

// Bright accent backgrounds always need dark ink, not the theme foreground —
// it flips to cream in dark mode and would wash out against these colors.
const DIFFICULTY_BG: Record<string, string> = {
  easy: "bg-[var(--lime)] text-[#111]",
  medium: "bg-[var(--gold)] text-[#111]",
  hard: "bg-[var(--pink)] text-[#111]",
  unknown: "bg-[var(--surface)]",
};

export function EvaluationListItem({ item }: { item: EvaluationListItemData }) {
  return (
    <Link
      href={`/evaluation/${item.id}`}
      className="card-paper group flex items-center justify-between rounded-xl px-4 py-3 transition-transform hover:-translate-y-0.5"
    >
      <div className="flex flex-col">
        <span className="font-extrabold">{item.problem_title}</span>
        <span className="text-sm font-medium opacity-70">
          {new Date(item.created_at).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>
      <div className="flex items-center gap-4">
        <span
          className={`brutal-chip px-2 py-0.5 text-xs ${DIFFICULTY_BG[item.problem_difficulty] ?? DIFFICULTY_BG.unknown}`}
        >
          {item.problem_difficulty}
        </span>
        <span className="display-heading text-2xl tabular-nums">
          {Math.round(item.overall_score * 100)}
        </span>
        <span aria-hidden className="opacity-0 transition-opacity group-hover:opacity-100">
          ↗
        </span>
      </div>
    </Link>
  );
}
