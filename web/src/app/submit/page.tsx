import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProblemById } from "@/lib/storage/problems-storage";
import { SubmitForm } from "./SubmitForm";

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: Promise<{ problem_id?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { problem_id: problemIdParam } = await searchParams;
  const problemId = problemIdParam ? Number.parseInt(problemIdParam, 10) : null;
  const problem =
    problemId !== null && Number.isFinite(problemId) ? await getProblemById(problemId) : null;

  // SubmitForm renders its own full-bleed, full-height workspace (see
  // FullBleed.tsx) — no wrapping container here, the split-panel layout is
  // the entire page.
  return <SubmitForm problem={problem} />;
}
