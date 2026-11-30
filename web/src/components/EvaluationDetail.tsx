import type { EvaluationRecord } from "@/lib/core/schemas/evaluation";

function Pct({ value }: { value: number }) {
  return <span className="tabular-nums">{Math.round(value * 100)}</span>;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card-paper flex flex-col gap-3 rounded-2xl p-5">
      <h2 className="display-heading text-xl">{title}</h2>
      {children}
    </section>
  );
}

// Bright accent backgrounds always need dark ink, not the theme foreground —
// it flips to cream in dark mode and would wash out against these colors.
const DIFFICULTY_BG: Record<string, string> = {
  easy: "bg-[var(--lime)] text-[#111]",
  medium: "bg-[var(--gold)] text-[#111]",
  hard: "bg-[var(--pink)] text-[#111]",
  unknown: "bg-[var(--surface)]",
};

export function EvaluationDetail({ record }: { record: EvaluationRecord }) {
  const score = record.overall.derived_solution_score ?? record.overall.solution_score;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="display-heading text-3xl">{record.problem.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
          <span
            className={`brutal-chip px-2 py-0.5 text-xs ${DIFFICULTY_BG[record.problem.difficulty] ?? DIFFICULTY_BG.unknown}`}
          >
            {record.problem.difficulty}
          </span>
          <span className="brutal-chip bg-[var(--indigo)] px-2 py-0.5 text-xs text-white">
            {record.submission.language}
          </span>
          <span className="script-accent text-base opacity-70">
            {new Date(record.created_at).toLocaleString()}
          </span>
          {record.duplicate_analysis.possible_duplicate && (
            <span className="brutal-chip bg-[var(--surface)] px-2 py-0.5 text-xs">
              duplicate attempt #{record.duplicate_analysis.prior_attempt_count + 1}
            </span>
          )}
        </div>
      </header>

      <div className="flex items-baseline gap-3 rounded-2xl bg-[var(--foreground)] px-6 py-5 text-[var(--background)]">
        <span className="display-heading text-6xl tabular-nums text-[var(--gold)]">
          {Math.round(score * 100)}
        </span>
        <span className="condensed-label text-sm">/ 100 overall</span>
      </div>

      <Section title="Topics">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[var(--border)]">
                <th className="condensed-label py-2 pr-4">Topic</th>
                <th className="condensed-label py-2 pr-4">Mastery</th>
                <th className="condensed-label py-2 pr-4">Confidence</th>
                <th className="condensed-label py-2">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {record.topics.map((t) => (
                <tr key={t.topic} className="dashed-row">
                  <td className="py-2 pr-4 font-extrabold">{t.topic}</td>
                  <td className="py-2 pr-4">
                    <Pct value={t.mastery_score} />
                  </td>
                  <td className="py-2 pr-4">
                    <Pct value={t.confidence} />
                  </td>
                  <td className="py-2 opacity-80">{t.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Analysis">
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          {Object.entries(record.analysis).map(([key, dim]) => (
            <div key={key} className="dashed-row flex items-center justify-between gap-2 pb-1">
              <span className="capitalize opacity-80">
                {key.replace(/_/g, " ")}
              </span>
              <span className="font-extrabold tabular-nums">
                {Math.round(("score" in dim ? dim.score : 0) * 100)}
              </span>
            </div>
          ))}
        </div>
      </Section>

      {record.errors.length > 0 && (
        <Section title="Errors">
          <ul className="flex flex-col gap-2 text-sm">
            {record.errors.map((e, i) => (
              <li key={i} className="card-paper rounded-xl bg-[var(--pink)] px-3 py-2 text-[#111]">
                <div className="font-extrabold capitalize">{e.type.replace(/_/g, " ")}</div>
                <div className="opacity-90">{e.description}</div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Feedback">
        <p className="script-accent text-xl">{record.feedback.summary}</p>

        {record.feedback.what_was_done_well.length > 0 && (
          <div>
            <h3 className="condensed-label text-sm">What was done well</h3>
            <ul className="list-inside list-disc text-sm opacity-80">
              {record.feedback.what_was_done_well.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        {record.feedback.what_could_be_improved.length > 0 && (
          <div>
            <h3 className="condensed-label text-sm">What could be improved</h3>
            <ul className="list-inside list-disc text-sm opacity-80">
              {record.feedback.what_could_be_improved.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="condensed-label text-sm">Better approach</h3>
          <p className="text-sm opacity-80">{record.feedback.better_approach}</p>
        </div>

        {record.feedback.recommended_topics_to_practice.length > 0 && (
          <div>
            <h3 className="condensed-label text-sm">
              Recommended topics to practice
            </h3>
            <p className="text-sm opacity-80">
              {record.feedback.recommended_topics_to_practice.join(", ")}
            </p>
          </div>
        )}
      </Section>
    </div>
  );
}
