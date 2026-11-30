import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { listEvaluations, loadAllEvaluations } from "@/lib/storage/supabase-storage";
import { buildSkillProfile } from "@/lib/core/aggregation";
import { recommendProblem } from "@/lib/recommender";
import { computeDashboardStats } from "@/lib/dashboard-stats";
import { EvaluationListItem } from "@/components/EvaluationListItem";
import { RecommendedProblemCard } from "@/components/RecommendedProblemCard";
import { DashboardStatsBar } from "@/components/DashboardStatsBar";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // recommendProblem() re-derives the skill profile from scratch internally
  // (it only exposes the single recommendProblem(userId) entry point), so
  // the profile used for the Knowledge Map below is computed a second time
  // from the same evaluations. Both are cheap at this app's scale.
  const [evaluations, recommendation] = await Promise.all([
    loadAllEvaluations(user.id),
    recommendProblem(user.id),
  ]);
  const evaluationList = await listEvaluations(user.id);
  const skillProfile = buildSkillProfile(evaluations);
  const stats = await computeDashboardStats(evaluations, skillProfile);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="display-heading text-3xl">Your evaluations</h1>
        <Link href="/submit" className="brutal-btn brutal-btn--lime px-4 py-2.5 text-sm">
          Submit Solution ↗
        </Link>
      </div>

      <DashboardStatsBar stats={stats} />

      <Link
        href="/knowledge-tree"
        className="brutal-btn brutal-btn--surface self-start px-4 py-2.5 text-sm"
      >
        View Knowledge Tree →
      </Link>

      <RecommendedProblemCard problem={recommendation} />

      {evaluationList.length === 0 ? (
        <p className="card-paper rounded-2xl p-4 text-sm font-bold">
          No evaluations yet. Submit a solution to get started.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {evaluationList.map((item) => (
            <EvaluationListItem key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
