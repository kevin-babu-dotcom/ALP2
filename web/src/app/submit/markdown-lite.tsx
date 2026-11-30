import type { ReactNode } from "react";

/**
 * Minimal, safe (no dangerouslySetInnerHTML) renderer for the patterns the
 * CSV dataset's descriptions actually use: backtick code spans, **bold**,
 * and "- "/"* " bullet lines. Not a general Markdown/CommonMark parser —
 * just the handful of constructs LeetCode's own descriptions use.
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = regex.exec(text))) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      tokens.push(
        <code
          key={`${keyPrefix}-${i++}`}
          className="rounded bg-white/10 px-1 py-0.5 font-mono text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else {
      tokens.push(<strong key={`${keyPrefix}-${i++}`}>{token.slice(2, -2)}</strong>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) tokens.push(text.slice(lastIndex));
  return tokens;
}

/** Renders a block of prose: blank-line-separated paragraphs, "- "/"* " lines become a bullet list. */
export function MarkdownLite({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/).filter(Boolean);

  return (
    <>
      {blocks.map((block, blockIndex) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        const isList = lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l.trim()));

        if (isList) {
          return (
            <ul key={blockIndex} className="list-inside list-disc space-y-1">
              {lines.map((line, i) => (
                <li key={i}>{renderInline(line.trim().replace(/^[-*]\s+/, ""), `b${blockIndex}l${i}`)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={blockIndex} className="whitespace-pre-wrap">
            {lines.map((line, i) => (
              <span key={i}>
                {renderInline(line, `b${blockIndex}l${i}`)}
                {i < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}

export interface ParsedDescription {
  intro: string;
  examples: string[];
  constraints: string | null;
}

/**
 * Splits a LeetCode-style description into the general prose, an "Example
 * N:" block per example, and a trailing "Constraints:" section (peeled off
 * the last example block, since it always follows the last example inline).
 * Falls back to treating the whole text as `intro` if no "Example N:"
 * marker is found — safe for descriptions that don't follow this format.
 */
export function parseDescription(description: string): ParsedDescription {
  const parts = description.split(/\n(?=Example \d+:)/);
  const intro = parts[0]?.trim() ?? "";
  const rest = parts.slice(1);

  let constraints: string | null = null;
  const examples = rest.map((chunk, i) => {
    if (i === rest.length - 1) {
      const constraintsSplit = chunk.split(/\n(?=Constraints:)/);
      if (constraintsSplit.length > 1) {
        constraints = constraintsSplit[1].replace(/^Constraints:\s*/, "").trim();
        return constraintsSplit[0].trim();
      }
    }
    return chunk.trim();
  });

  return { intro, examples, constraints };
}

/** One "Example N: ... Input/Output/Explanation" block, terminal-styled. */
export function ExampleBlock({ text, index }: { text: string; index: number }) {
  const body = text.replace(/^Example \d+:\s*/, "");
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <p className="condensed-label mb-1 text-xs text-[var(--lime)]">Example {index + 1}</p>
      <pre className="whitespace-pre-wrap font-mono text-xs text-white/90">{body}</pre>
    </div>
  );
}

/** The "Constraints:" section, one bullet per line, with inline code spans. */
export function ConstraintsBlock({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <div>
      <p className="condensed-label mb-1 text-xs text-white/60">Constraints</p>
      <ul className="list-inside list-disc space-y-1 text-sm">
        {lines.map((line, i) => (
          <li key={i}>{renderInline(line, `c${i}`)}</li>
        ))}
      </ul>
    </div>
  );
}
