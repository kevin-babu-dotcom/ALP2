import type { ReactNode } from "react";
import type { DashboardStats } from "@/lib/dashboard-stats";

function StatCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: ReactNode;
  subtext: string;
}) {
  return (
    <div className="card-paper flex flex-col gap-2 rounded-2xl p-4">
      <span className="condensed-label text-xs opacity-70">{label}</span>
      <span className="display-heading inline-flex w-fit items-baseline rounded-lg bg-[var(--yellow)] px-3 py-1 text-2xl text-[#111] tabular-nums">
        {value}
      </span>
      <span className="text-xs font-medium opacity-70">{subtext}</span>
    </div>
  );
}

export function DashboardStatsBar({ stats }: { stats: DashboardStats }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard
        label="Problems Solved"
        value={stats.problemsSolved}
        subtext="total submissions"
      />
      <StatCard
        label="Concepts Covered"
        value={stats.conceptsCovered}
        subtext={`of ${stats.totalTopics} topics`}
      />
      <StatCard
        label="Strongest Topic"
        value={stats.strongestTopic?.name ?? "—"}
        subtext={
          stats.strongestTopic ? `${stats.strongestTopic.masteryPct}% mastery` : "—"
        }
      />
      <StatCard
        label="Needs Work"
        value={stats.needsWorkTopic?.name ?? "—"}
        subtext={stats.needsWorkTopic ? `${stats.needsWorkTopic.masteryPct}% mastery` : "—"}
      />
      <div className="card-paper flex flex-col gap-2 rounded-2xl p-4">
        <span className="condensed-label text-xs opacity-70">Problems by Difficulty</span>
        <div className="flex items-center gap-1.5">
          <span className="brutal-chip bg-[var(--lime)] px-2 py-1 text-xs text-[#111]">
            Easy {stats.byDifficulty.easy}
          </span>
          <span className="brutal-chip bg-[var(--gold)] px-2 py-1 text-xs text-[#111]">
            Med {stats.byDifficulty.medium}
          </span>
          <span className="brutal-chip bg-[var(--pink)] px-2 py-1 text-xs text-[#111]">
            Hard {stats.byDifficulty.hard}
          </span>
        </div>
        <span className="text-xs font-medium opacity-70">by difficulty</span>
      </div>
    </div>
  );
}
