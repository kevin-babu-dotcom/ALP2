"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Escapes the root layout's centered `max-w-4xl mx-auto` <main> container so
 * this page can use the full viewport width, and sizes itself to exactly
 * fill the remaining height below *everything* above it (ticker + header)
 * so the outer page never scrolls (only the panels inside do).
 *
 * Width escape is a static CSS trick (works regardless of how tall the
 * chrome above is). Height can't be a static calc() — the ticker/header's
 * combined height depends on responsive font sizes and isn't a round
 * number — so it's measured from this element's own `getBoundingClientRect
 * ().top` (i.e. "whatever's already been laid out above me") rather than
 * querying a specific sibling by tag, which broke once (only accounted for
 * `<header>`, missing the ticker above it, leaving a vertical — then via
 * `w-screen`, horizontal too — scrollbar). This intentionally doesn't touch
 * layout.tsx: modifying the shared root layout to special-case one route
 * would affect every other page.
 */
export function FullBleed({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState("100vh");

  useEffect(() => {
    const measure = () => {
      if (!ref.current) return;
      const top = ref.current.getBoundingClientRect().top;
      setHeight(`calc(100vh - ${top}px)`);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] -my-8 w-screen overflow-hidden bg-black text-white"
      style={{ height }}
    >
      {children}
    </div>
  );
}
