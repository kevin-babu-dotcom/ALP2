import Link from "next/link";
import type { Problem } from "@/lib/recommender";

// Bright accent backgrounds always need dark ink, not the theme foreground —
// it flips to cream in dark mode and would wash out against these colors.
const DIFFICULTY_BG: Record<string, string> = {
  easy: "bg-[var(--lime)] text-[#111]",
  medium: "bg-[var(--gold)] text-[#111]",
  hard: "bg-[var(--pink)] text-[#111]",
};

export function RecommendedProblemCard({ problem }: { problem: Problem }) {
  const difficultyClass =
    DIFFICULTY_BG[problem.difficulty.toLowerCase()] ?? "bg-[var(--surface)]";

  return (
    <div className="card-paper flex flex-col gap-4 rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="script-accent text-lg opacity-70">recommended for you</p>
        <span className={`brutal-chip px-2 py-0.5 text-xs ${difficultyClass}`}>
          {problem.difficulty}
        </span>
      </div>

      <h2 className="display-heading text-2xl">{problem.title}</h2>

      {problem.topics.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {problem.topics.map((topic) => (
            <span key={topic} className="brutal-chip bg-[var(--indigo)] px-2 py-0.5 text-xs text-white">
              {topic}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/submit?problem_id=${problem.id}`}
          className="brutal-btn brutal-btn--lime px-4 py-2.5 text-sm"
        >
          Solve This Problem ↗
        </Link>
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-bold underline decoration-2 underline-offset-2"
        >
          View on LeetCode
        </a>
      </div>
    </div>
  );
}
