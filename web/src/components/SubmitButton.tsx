"use client";

import { useFormStatus } from "react-dom";

const SOLID_CLASS = "brutal-btn brutal-btn--lime px-4 py-3 text-sm normal-case";
const OUTLINE_CLASS =
  "inline-flex items-center justify-center rounded-full border-2 border-[var(--lime)] bg-transparent px-4 py-2.5 text-sm font-bold normal-case text-[var(--lime)] transition-colors hover:bg-[var(--lime)] hover:text-[#111] disabled:opacity-50";

export function SubmitButton({
  variant = "solid",
  fullWidth = true,
}: {
  variant?: "solid" | "outline";
  fullWidth?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`${variant === "outline" ? OUTLINE_CLASS : SOLID_CLASS} ${fullWidth ? "w-full" : ""}`}
    >
      {pending
        ? "Evaluating your solution… this can take a minute (may queue during busy periods)"
        : "Submit for Evaluation"}
    </button>
  );
}
