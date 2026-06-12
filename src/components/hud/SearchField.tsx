"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { WallHonoree } from "@/lib/types";
import { BRANCHES } from "@/config/branches";
import { serviceYears } from "@/lib/format";

/**
 * Wall HUD search: as-you-type over the loaded wall, picking a result flies
 * the camera to that brick. Full search lives at /roster.
 */
export function SearchField({
  honorees,
  onPick,
}: {
  honorees: WallHonoree[];
  onPick: (index: number) => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    const out: { h: WallHonoree; i: number }[] = [];
    for (let i = 0; i < honorees.length && out.length < 8; i++) {
      const h = honorees[i];
      const hay = `${h.firstName} ${h.lastName} ${h.rank ?? ""}`.toLowerCase();
      if (hay.includes(needle)) out.push({ h, i });
    }
    return out;
  }, [q, honorees]);

  return (
    <div ref={boxRef} style={{ position: "relative", width: "min(280px, 56vw)" }}>
      <input
        className="ui"
        type="search"
        placeholder="Find a name…"
        value={q}
        aria-label="Search honorees"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter") router.push(`/roster?q=${encodeURIComponent(q)}`);
        }}
        style={{
          width: "100%",
          background: "rgba(22,24,28,0.6)",
          border: "1px solid var(--hairline)",
          borderRadius: 3,
          color: "var(--parchment-50)",
          padding: "0.55em 0.9em",
          fontSize: "0.85rem",
          caretColor: "var(--accent)",
          backdropFilter: "blur(10px)",
        }}
      />
      {open && results.length > 0 && (
        <div
          className="signage"
          style={{ position: "absolute", top: "110%", left: 0, right: 0, padding: "0.3rem", maxHeight: 320, overflowY: "auto" }}
        >
          {results.map(({ h, i }) => (
            <button
              key={h.id}
              onClick={() => {
                setQ("");
                setOpen(false);
                onPick(i);
              }}
              style={{ display: "flex", alignItems: "center", gap: "0.6rem", width: "100%", padding: "0.5rem 0.6rem", textAlign: "left" }}
            >
              <span className="branch-pip" style={{ color: BRANCHES[h.branch].accent, background: BRANCHES[h.branch].accent }} />
              <span className="ledger-name" style={{ fontSize: "0.85rem" }}>
                {h.firstName} {h.lastName}
              </span>
              <span className="ui" style={{ marginLeft: "auto", fontSize: "0.68rem", opacity: 0.7 }}>
                {serviceYears(h) ?? BRANCHES[h.branch].shortName}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
