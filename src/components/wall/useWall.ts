"use client";

import { useEffect, useMemo, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { WallSim } from "./sim";
import { WallApi } from "./api";
import {
  useQualityTier,
  usePrefersReducedMotion,
  supportsWebGL,
} from "./quality";
import type { WallHonoree } from "@/lib/types";
import { themeFor, type WallFilter } from "@/config/branches";

gsap.registerPlugin(useGSAP);
// Clock-true tweens even when frames stall (slow GPUs, kiosk hiccups):
// choreography stays synced to real time instead of stretching.
gsap.ticker.lagSmoothing(0);

/** Shared wall setup for the main wall, the donation flow, and presentation. */
export function useWall(honorees: WallHonoree[], initialFilter: WallFilter = "ALL") {
  const reducedMotion = usePrefersReducedMotion();
  const tier = useQualityTier();
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [filter, setFilterState] = useState<WallFilter>(initialFilter);

  // sim + api live for the lifetime of the experience
  const api = useMemo(() => {
    const sim = new WallSim(honorees);
    sim.filter = initialFilter;
    if (initialFilter !== "ALL") sim.snap();
    const api = new WallApi(sim);
    if (typeof window !== "undefined") {
      // E2E/debug handle — also how kiosk operators can poke the scene
      (window as unknown as { __wallApi?: WallApi }).__wallApi = api;
    }
    return api;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.reducedMotion = reducedMotion;
  }, [api, reducedMotion]);

  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  // The 2D layer shares the accent with the scene: re-point the CSS token.
  useEffect(() => {
    const theme = themeFor(filter);
    document.documentElement.style.setProperty(
      "--accent",
      filter === "ALL" ? "var(--bronze-500)" : theme.secondary,
    );
    return () => {
      document.documentElement.style.setProperty("--accent", "var(--bronze-500)");
    };
  }, [filter]);

  const setFilter = (f: WallFilter): Promise<void> => {
    setFilterState(f);
    return api.setFilter(f);
  };

  return { api, sim: api.sim, tier, reducedMotion, webgl, filter, setFilter };
}
