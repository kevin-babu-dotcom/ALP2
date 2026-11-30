"use client";

export default function SubmitError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card-paper mx-auto mt-8 flex max-w-2xl flex-col gap-4 rounded-2xl bg-[var(--pink)] p-6 text-[#111]">
      <h1 className="display-heading text-2xl">Evaluation failed</h1>
      <p className="text-sm font-bold">
        {error.message || "Something went wrong while evaluating your solution."}
      </p>
      <button onClick={reset} className="brutal-btn brutal-btn--surface w-fit px-4 py-2 text-sm">
        Try again
      </button>
    </div>
  );
}
