import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadEvaluation } from "@/lib/storage/supabase-storage";
import { EvaluationDetail } from "@/components/EvaluationDetail";

export default async function EvaluationPage(props: PageProps<"/evaluation/[id]">) {
  const { id } = await props.params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const record = await loadEvaluation(id, user.id);
  if (!record) notFound();

  return <EvaluationDetail record={record} />;
}
