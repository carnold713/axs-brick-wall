"use client";

import { useEffect, useState } from "react";
import { EmblemSVG } from "@/components/emblem/EmblemSVG";
import { SITE } from "@/config/site";

/**
 * Branded loading sequence: the unified emblem etches in stroke-by-stroke as
 * the progress indicator — never a spinner. Holds a minimum beat so the
 * arrival feels composed rather than flickering away.
 */
export function LoadingVeil({ done }: { done: boolean }) {
  const [progress, setProgress] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1400;
      // ease toward 90% on a clock; completion arrives with `done`
      setProgress(Math.min(0.9, 1 - Math.pow(1 - Math.min(t, 1), 2)) );
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [done]);

  useEffect(() => {
    if (!done) return;
    setProgress(1);
    const id = setTimeout(() => setHidden(true), 650);
    return () => clearTimeout(id);
  }, [done]);

  return (
    <div className="loading-veil" data-done={hidden} aria-hidden={hidden}>
      <EmblemSVG motif="laurel" size={110} color="var(--bronze-500)" strokeWidth={2.5} progress={progress} />
      <div className="display" style={{ fontSize: "0.95rem", letterSpacing: "0.4em" }}>
        {SITE.name.toUpperCase()}
      </div>
      <div className="ui" style={{ fontSize: "0.65rem", letterSpacing: "0.3em", opacity: 0.6 }}>
        {SITE.tagline.toUpperCase()}
      </div>
    </div>
  );
}
