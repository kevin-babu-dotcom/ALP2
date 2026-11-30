"use client";

import { useState } from "react";
import Editor from "@monaco-editor/react";
import { SubmitButton } from "@/components/SubmitButton";

export const LANGUAGES = [
  "python",
  "javascript",
  "typescript",
  "java",
  "c++",
  "c",
  "c#",
  "go",
  "rust",
  "kotlin",
  "swift",
  "ruby",
];

/** Our dropdown value -> Monaco's built-in language id, for editor syntax highlighting. */
export const MONACO_LANGUAGE_MAP: Record<string, string> = {
  python: "python",
  javascript: "javascript",
  typescript: "typescript",
  java: "java",
  "c++": "cpp",
  c: "c",
  "c#": "csharp",
  go: "go",
  rust: "rust",
  kotlin: "kotlin",
  swift: "swift",
  ruby: "ruby",
};

export function CodePanel({
  language,
  onLanguageChange,
  code,
  onCodeChange,
}: {
  language: string;
  onLanguageChange: (lang: string) => void;
  code: string;
  onCodeChange: (code: string) => void;
}) {
  const [showNotes, setShowNotes] = useState(false);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 p-3">
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white focus:border-[var(--lime)] focus:outline-none"
          aria-label="Language"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang} value={lang} className="bg-black">
              {lang}
            </option>
          ))}
        </select>

        <SubmitButton variant="outline" fullWidth={false} />
      </div>

      {/* Hidden input feeds the currently-selected language into the same
          server action FormData the visible <select> used to provide directly. */}
      <input type="hidden" name="language" value={language} />
      <input type="hidden" name="code" value={code} />

      <div className="min-h-0 flex-1">
        <Editor
          height="100%"
          language={MONACO_LANGUAGE_MAP[language] ?? "plaintext"}
          theme="vs-dark"
          value={code}
          onChange={(value) => onCodeChange(value ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 14 }}
        />
      </div>

      <div className="border-t border-neutral-800">
        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className="condensed-label w-full px-3 py-2 text-left text-xs text-white/60 hover:text-[var(--lime)]"
        >
          {showNotes ? "▾" : "▸"} Add Notes
        </button>
        {showNotes && (
          <textarea
            name="notes"
            rows={3}
            placeholder="Optional notes about your approach…"
            className="w-full resize-none border-t border-neutral-800 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
        )}
      </div>
    </div>
  );
}
