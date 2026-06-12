"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { WallHonoree } from "@/lib/types";
import type { WallFilter } from "@/config/branches";
import { useWall } from "./useWall";
import { WallCanvas } from "./WallCanvas";
import { BranchToggle } from "@/components/hud/BranchToggle";
import { DetailPanel } from "@/components/hud/DetailPanel";
import { SearchField } from "@/components/hud/SearchField";
import { WallFallback } from "@/components/fallback/WallFallback";
import { LoadingVeil } from "./LoadingVeil";
import { serviceYears } from "@/lib/format";

/**
 * The main wall experience: plaza scene + HUD signage, branch toggle, search,
 * brick hover/click, detail panel, and deep-link arrival (camera flight to a
 * specific brick, §8).
 */
export function WallExperience({
  honorees,
  focusSlug = null,
  initialFilter = "ALL",
}: {
  honorees: WallHonoree[];
  focusSlug?: string | null;
  initialFilter?: WallFilter;
}) {
  const { api, sim, tier, reducedMotion, webgl, filter, setFilter } = useWall(
    honorees,
    initialFilter,
  );
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const pointer = useRef({ x: 0, y: 0 });
  const arrivalDone = useRef(false);

  useEffect(() => {
    api.onHover = (i) => setHovered(i);
    return () => {
      api.onHover = null;
    };
  }, [api]);

  // establishing shot + deep-link arrival
  useEffect(() => {
    if (!ready || arrivalDone.current) return;
    arrivalDone.current = true;
    (async () => {
      if (focusSlug) {
        const i = sim.honorees.findIndex((h) => h.slug === focusSlug);
        if (i >= 0) {
          await api.resetView(0.01);
          await new Promise((r) => setTimeout(r, 350));
          await api.flyToBrick(i, { duration: reducedMotion ? 0.05 : 2.6 });
          setSelected(i);
          return;
        }
      }
      await api.resetView(reducedMotion ? 0.05 : 3.2);
    })();
  }, [ready, focusSlug, api, sim, reducedMotion]);

  const handleFilter = async (f: WallFilter) => {
    if (transitioning) return;
    setSelected(null);
    setTransitioning(true);
    await setFilter(f);
    await api.resetView(1.4);
    setTransitioning(false);
  };

  const handleSelect = async (i: number) => {
    setSelected(i);
    await api.flyToBrick(i);
  };

  if (webgl === false) return <WallFallback honorees={honorees} />;

  const hoveredHonoree = hovered !== null ? sim.honorees[hovered] : null;

  return (
    <div
      style={{ position: "fixed", inset: 0, overflow: "hidden" }}
      onPointerMove={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY };
      }}
    >
      {webgl && (
        <WallCanvas
          api={api}
          tier={tier}
          filter={filter}
          reducedMotion={reducedMotion}
          onSelect={handleSelect}
          onReady={() => setReady(true)}
        />
      )}

      <LoadingVeil done={ready} />

      {/* HUD signage at the edges */}
      <div className="hud">
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            padding: "1.1rem clamp(1rem, 3vw, 2.2rem)",
            flexWrap: "wrap",
          }}
        >
          <Link href="/" className="masthead">
            The <em>Honor</em> Wall
          </Link>
          <BranchToggle value={filter} onChange={handleFilter} disabled={transitioning} />
          <nav style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
            <SearchField honorees={sim.honorees} onPick={handleSelect} />
            <Link href="/roster" className="btn-ghost" style={{ padding: "0.55em 1em" }}>
              Roster
            </Link>
            <Link href="/honor" className="btn-bronze" style={{ padding: "0.55em 1.2em" }}>
              Honor someone
            </Link>
          </nav>
        </header>

        <footer
          style={{
            display: "flex",
            justifyContent: "center",
            padding: "0 1rem 1.2rem",
          }}
        >
          <p
            className="ui"
            style={{ fontSize: "0.68rem", letterSpacing: "0.18em", opacity: 0.55, textAlign: "center" }}
          >
            {sim.count.toLocaleString()} BRICKS · EACH ONE A LIFE OF SERVICE
          </p>
        </footer>
      </div>

      {/* hover tooltip nameplate */}
      {hoveredHonoree && selected === null && (
        <div
          className="signage ui"
          style={{
            position: "fixed",
            left: pointer.current.x + 14,
            top: pointer.current.y + 14,
            padding: "0.45rem 0.8rem",
            fontSize: "0.75rem",
            letterSpacing: "0.12em",
            pointerEvents: "none",
            zIndex: 20,
            whiteSpace: "nowrap",
          }}
        >
          <span className="display" style={{ fontSize: "0.8rem" }}>
            {hoveredHonoree.firstName} {hoveredHonoree.lastName}
          </span>
          {serviceYears(hoveredHonoree) && (
            <span style={{ opacity: 0.7, marginLeft: "0.7em" }}>{serviceYears(hoveredHonoree)}</span>
          )}
        </div>
      )}

      {selected !== null && sim.honorees[selected] && (
        <DetailPanel
          honoree={sim.honorees[selected]}
          reducedMotion={reducedMotion}
          onClose={() => {
            setSelected(null);
            api.resetView(1.8);
          }}
        />
      )}
    </div>
  );
}
