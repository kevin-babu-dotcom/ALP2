import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadAllEvaluations } from "@/lib/storage/supabase-storage";
import { buildSkillProfile } from "@/lib/core/aggregation";
import { KnowledgeTree } from "@/components/KnowledgeTree";

export default async function KnowledgeTreePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const evaluations = await loadAllEvaluations(user.id);
  const skillProfile = buildSkillProfile(evaluations);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="display-heading text-3xl">Knowledge Tree</h1>

      {evaluations.length === 0 && (
        <p className="card-paper rounded-2xl p-4 text-sm font-bold">
          Submit your first solution to start filling your knowledge tree.
        </p>
      )}

      <KnowledgeTree skillProfile={skillProfile} />
    </div>
  );
}
