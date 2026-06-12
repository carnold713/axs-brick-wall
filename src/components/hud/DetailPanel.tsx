"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { WallHonoree } from "@/lib/types";
import { BRANCHES } from "@/config/branches";
import { serviceYears, honoredBy, plaqueName } from "@/lib/format";
import { EmblemSVG } from "@/components/emblem/EmblemSVG";

/**
 * Etched-glass sign beside the brick: full plaque info, dedication, donor
 * count (we show count, not dollars), share, and "Add to this honor".
 */
export function DetailPanel({
  honoree,
  onClose,
  reducedMotion,
}: {
  honoree: WallHonoree;
  onClose: () => void;
  reducedMotion: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const theme = BRANCHES[honoree.branch];
  const years = serviceYears(honoree);

  useGSAP(
    () => {
      if (reducedMotion || !ref.current) return;
      gsap.fromTo(
        ref.current,
        { x: 48, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.7, ease: "power3.out" },
      );
    },
    { dependencies: [honoree.id], scope: ref },
  );

  const share = async () => {
    const url = `${window.location.origin}/wall/${honoree.slug}`;
    const title = `In honor of ${honoree.firstName} ${honoree.lastName}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* user dismissed — fall through to copy */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <aside
      ref={ref}
      className="signage"
      style={{
        position: "absolute",
        right: "clamp(0.8rem, 3vw, 2.5rem)",
        top: "50%",
        transform: "translateY(-50%)",
        width: "min(360px, calc(100vw - 1.6rem))",
        padding: "1.8rem 1.6rem 1.5rem",
        zIndex: 12,
      }}
      aria-label={`Plaque details for ${honoree.firstName} ${honoree.lastName}`}
    >
      <button
        onClick={onClose}
        aria-label="Close panel"
        style={{ position: "absolute", top: "0.7rem", right: "0.9rem", opacity: 0.7, fontSize: "1.1rem" }}
      >
        ✕
      </button>

      <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", marginBottom: "1rem" }}>
        <EmblemSVG motif={theme.emblem} size={42} color={theme.secondary} strokeWidth={4} />
        <div>
          <div className="eyebrow" style={{ color: theme.secondary }}>{theme.name}</div>
          {honoree.rank && (
            <div className="ui" style={{ fontSize: "0.72rem", letterSpacing: "0.2em", opacity: 0.8 }}>
              {honoree.rank.toUpperCase()}
            </div>
          )}
        </div>
      </div>

      <h2 className="display" style={{ fontSize: "1.45rem", margin: "0 0 0.2rem", lineHeight: 1.25 }}>
        {plaqueName(honoree)}
      </h2>
      {years && (
        <div className="ui" style={{ fontSize: "0.78rem", letterSpacing: "0.22em", opacity: 0.85 }}>
          {years}
        </div>
      )}

      <hr className="signage-rule" style={{ margin: "1.1rem 0" }} />

      {honoree.dedication && (
        <p style={{ fontStyle: "italic", margin: "0 0 1rem", fontSize: "0.95rem", color: "var(--parchment-50)" }}>
          “{honoree.dedication}”
        </p>
      )}

      <div className="ui" style={{ fontSize: "0.78rem", letterSpacing: "0.14em", color: "var(--accent)", marginBottom: "1.3rem" }}>
        {honoredBy(honoree.donorCount)}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        <Link href={`/honor?for=${honoree.slug}`} className="btn-bronze" style={{ justifyContent: "center" }}>
          Add to this honor
        </Link>
        <button className="btn-ghost" onClick={share} style={{ justifyContent: "center" }}>
          {copied ? "Link copied" : "Share this plaque"}
        </button>
      </div>
    </aside>
  );
}
