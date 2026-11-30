"use client";

import { useCallback, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { submitEvaluation } from "./actions";
import type { Problem } from "@/lib/recommender";
import { FullBleed } from "./FullBleed";
import { ProblemPanel } from "./ProblemPanel";
import { CodePanel, LANGUAGES } from "./CodePanel";

const MIN_SPLIT = 25;
const MAX_SPLIT = 70;

export function SubmitForm({ problem }: { problem?: Problem | null }) {
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const [code, setCode] = useState("");
  const [leftPercent, setLeftPercent] = useState(40);

  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const onDragStart = useCallback((e: ReactPointerEvent) => {
    e.preventDefault();
    draggingRef.current = true;

    const onMove = (moveEvent: PointerEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const percent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setLeftPercent(Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, percent)));
    };

    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, []);

  return (
    <FullBleed>
      <form action={submitEvaluation} className="h-full">
        {problem && <input type="hidden" name="problem_id" value={problem.id} />}

        <div
          ref={containerRef}
          className="flex h-full flex-col overflow-hidden md:flex-row"
          style={{ "--left-w": `${leftPercent}%` } as CSSProperties}
        >
          <div className="max-h-[50vh] overflow-hidden border-b border-neutral-800 md:h-full md:max-h-none md:w-[var(--left-w)] md:border-b-0 md:border-r">
            <ProblemPanel problem={problem} />
          </div>

          {/* Drag handle — desktop only, per spec ("hide drag handle" on mobile). */}
          <div
            onPointerDown={onDragStart}
            className="hidden w-1 shrink-0 cursor-col-resize bg-neutral-800 transition-colors hover:bg-[var(--lime)] md:block"
          />

          <div className="min-h-0 flex-1">
            <CodePanel
              language={language}
              onLanguageChange={setLanguage}
              code={code}
              onCodeChange={setCode}
            />
          </div>
        </div>
      </form>
    </FullBleed>
  );
}
