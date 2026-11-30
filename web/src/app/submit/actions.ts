"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { evaluateSubmission } from "@/lib/core/ai/evaluator";
import type { SubmissionInput } from "@/lib/core/scoring/derived";
import { getAppConfig } from "@/lib/config/app-config";
import {
  saveEvaluation,
  countPriorFingerprints,
  getCachedProblemData,
  saveProblemCache,
} from "@/lib/storage/supabase-storage";
import { markProblemSeen } from "@/lib/storage/problems-storage";

export async function submitEvaluation(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const code = String(formData.get("code") ?? "");
  if (!code.trim()) {
    throw new Error("Solution code is empty. Please paste your code.");
  }

  const submission: SubmissionInput = {
    title: String(formData.get("title") ?? ""),
    url: (formData.get("url") as string) || null,
    description: String(formData.get("description") ?? ""),
    constraints: (formData.get("constraints") as string) || undefined,
    language: String(formData.get("language") ?? ""),
    code,
    notes: (formData.get("notes") as string) || null,
  };

  const record = await evaluateSubmission({
    config: getAppConfig(),
    submission,
    countPriorFingerprints: (fingerprint) =>
      countPriorFingerprints(fingerprint, user.id),
    getCachedProblemData,
    saveProblemCache,
  });

  await saveEvaluation(record, user.id);

  const problemIdRaw = formData.get("problem_id");
  if (problemIdRaw) {
    const problemId = Number.parseInt(String(problemIdRaw), 10);
    if (Number.isFinite(problemId)) {
      await markProblemSeen(user.id, problemId);
    }
  }

  redirect(`/evaluation/${record.id}`);
}
