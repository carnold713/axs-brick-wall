"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { WallHonoree } from "@/lib/types";
import { BRANCHES, BRANCH_KEYS, type BranchKey } from "@/config/branches";
import { serviceYears } from "@/lib/format";
import { usePrefersReducedMotion } from "@/components/wall/quality";

gsap.registerPlugin(useGSAP);

type Sort = "name" | "date" | "branch";

/**
 * The Roster (§7): plaque-ledger rows, search-as-you-type (server query,
 * debounced, indexed on lastName), branch filter chips matching the wall's
 * segmented control. Clicking an entry transitions into the wall and flies
 * the camera to that brick via /wall/[slug].
 */
export function RosterClient({
  initial,
  initialQuery,
}: {
  initial: WallHonoree[];
  initialQuery: string;
}) {
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState(initialQuery);
  const [branch, setBranch] = useState<BranchKey | "">("");
  const [sort, setSort] = useState<Sort>("name");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current && !initialQuery) {
      firstRender.current = false;
      return;
    }
    firstRender.current = false;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (branch) params.set("branch", branch);
        params.set("sort", sort);
        const res = await fetch(`/api/honorees?${params}`, { signal: ctl.signal });
        if (res.ok) {
          const data = await res.json();
          setRows(data.honorees);
        }
      } catch {
        /* aborted or offline — keep current rows */
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      ctl.abort();
      clearTimeout(t);
    };
  }, [q, branch, sort, initialQuery]);

  useGSAP(
    () => {
      if (reducedMotion || !listRef.current) return;
      gsap.fromTo(
        listRef.current.children,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.025, ease: "power2.out", overwrite: true },
      );
    },
    { dependencies: [rows], scope: listRef },
  );

  return (
    <main style={{ maxWidth: 920, margin: "0 auto", padding: "3.2rem 1.2rem 6rem" }}>
      <header style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "2rem" }}>
        <div>
          <p className="eyebrow">The Honor Wall</p>
          <h1 className="display" style={{ fontSize: "2rem", margin: "0.2rem 0 0" }}>Roster</h1>
        </div>
        <nav style={{ display: "flex", gap: "0.6rem" }}>
          <Link href="/" className="btn-ghost">View the wall</Link>
          <Link href="/honor" className="btn-bronze">Honor someone</Link>
        </nav>
      </header>

      <div className="signage" style={{ padding: "1.1rem 1.2rem", marginBottom: "1.6rem", display: "flex", flexDirection: "column", gap: "0.9rem" }}>
        <input
          type="search"
          placeholder="Search by name or rank…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search the roster"
          style={{
            width: "100%",
            background: "rgba(22,24,28,0.55)",
            border: "1px solid var(--hairline)",
            borderRadius: 3,
            color: "var(--parchment-50)",
            fontFamily: "var(--font-body), serif",
            fontSize: "1.05rem",
            padding: "0.7em 1em",
            caretColor: "var(--accent)",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.8rem" }}>
          <div className="seg">
            <button aria-pressed={branch === ""} onClick={() => setBranch("")}>All</button>
            {BRANCH_KEYS.map((k) => (
              <button key={k} aria-pressed={branch === k} onClick={() => setBranch(k)}>
                {BRANCHES[k].shortName}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Sort">
            {(["name", "date", "branch"] as Sort[]).map((s) => (
              <button key={s} aria-pressed={sort === s} onClick={() => setSort(s)}>
                {s === "name" ? "Name" : s === "date" ? "Newest" : "Branch"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div ref={listRef} role="list" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1, transition: "opacity 0.3s" }}>
        {rows.map((h) => {
          const theme = BRANCHES[h.branch];
          const years = serviceYears(h);
          return (
            <Link key={h.id} href={`/wall/${h.slug}`} role="listitem" className="ledger-row">
              <span className="branch-pip" style={{ color: theme.accent, background: theme.accent }} aria-hidden />
              <span>
                <span className="ledger-name">
                  {h.rank ? `${h.rank} ` : ""}
                  {h.firstName} {h.lastName}
                </span>
                <span className="ui" style={{ display: "block", fontSize: "0.68rem", letterSpacing: "0.16em", opacity: 0.6, textTransform: "uppercase" }}>
                  {theme.name}
                </span>
              </span>
              <span className="ui" style={{ fontSize: "0.78rem", letterSpacing: "0.14em", opacity: 0.8 }}>
                {years ?? "—"}
              </span>
              <span className="ui donor-count" style={{ fontSize: "0.7rem", letterSpacing: "0.1em", color: "var(--accent)" }}>
                {h.donorCount} {h.donorCount === 1 ? "donor" : "donors"}
              </span>
            </Link>
          );
        })}
        {rows.length === 0 && (
          <p style={{ textAlign: "center", padding: "3rem 0", opacity: 0.7 }}>
            No names found{q ? ` for “${q}”` : ""}. Be the first to{" "}
            <Link href="/honor" style={{ color: "var(--accent)" }}>honor someone</Link>.
          </p>
        )}
      </div>
    </main>
  );
}
