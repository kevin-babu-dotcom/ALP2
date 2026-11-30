import type { Problem } from "@/lib/recommender";
import { MarkdownLite, parseDescription, ExampleBlock, ConstraintsBlock } from "./markdown-lite";

const DIFFICULTY_BADGE: Record<string, string> = {
  easy: "bg-[var(--lime)] text-[#111]",
  medium: "bg-[var(--yellow)] text-[#111]",
  hard: "bg-red-500 text-white",
};

const inputClass =
  "w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[var(--lime)] focus:outline-none";
const labelClass = "condensed-label text-xs text-white/60";

export function ProblemPanel({ problem }: { problem?: Problem | null }) {
  if (!problem) {
    return (
      <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
        <h1 className="display-heading text-2xl text-white">Submit a Solution</h1>
        <div className="flex flex-col gap-1">
          <label htmlFor="title" className={labelClass}>
            Problem Title
          </label>
          <input id="title" name="title" required className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="url" className={labelClass}>
            Problem URL (optional)
          </label>
          <input id="url" name="url" type="url" className={inputClass} />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="description" className={labelClass}>
            Problem Description
          </label>
          <textarea
            id="description"
            name="description"
            required
            rows={16}
            className={`${inputClass} flex-1 resize-none font-mono`}
          />
        </div>
      </div>
    );
  }

  const { intro, examples, constraints } = parseDescription(problem.description);
  const difficultyClass =
    DIFFICULTY_BADGE[problem.difficulty.toLowerCase()] ?? "bg-white/10 text-white";

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      {/* Read-only fields still post through the form exactly like the editable ones above. */}
      <input type="hidden" name="title" value={problem.title} />
      <input type="hidden" name="url" value={problem.url} />
      <input type="hidden" name="description" value={problem.description} />

      <h1 className="display-heading text-2xl text-white">{problem.title}</h1>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`brutal-chip px-2 py-0.5 text-xs ${difficultyClass}`}>
          {problem.difficulty}
        </span>
        {problem.topics.map((topic) => (
          <span
            key={topic}
            className="inline-flex items-center rounded-full bg-neutral-800 px-2.5 py-0.5 text-xs font-medium text-white"
          >
            {topic}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-4 text-sm leading-relaxed text-white/85">
        <MarkdownLite text={intro} />

        {examples.length > 0 && (
          <div className="flex flex-col gap-2">
            {examples.map((ex, i) => (
              <ExampleBlock key={i} text={ex} index={i} />
            ))}
          </div>
        )}

        {constraints && <ConstraintsBlock text={constraints} />}
      </div>
    </div>
  );
}
