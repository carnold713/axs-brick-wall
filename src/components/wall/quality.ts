"use client";

import { useEffect, useState } from "react";

/**
 * Quality tiers (§6):
 *  high — full scene: floor reflections, dust motes, soft shadows
 *  mid  — no reflections, simpler lighting
 *  low  — mobile: capped DPR ≤ 1.5, reduced brick noise, no particles
 */
export type QualityTier = "high" | "mid" | "low";

export function detectTier(): QualityTier {
  if (typeof window === "undefined") return "mid";
  const ua = navigator.userAgent;
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && /Mac/.test(ua) === false && window.innerWidth < 900);
  if (isMobile) return "low";
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency ?? 4;
  if ((mem !== undefined && mem <= 4) || cores <= 4) return "mid";
  return "high";
}

export function useQualityTier(): QualityTier {
  const [tier, setTier] = useState<QualityTier>("mid");
  useEffect(() => setTier(detectTier()), []);
  return tier;
}

/** `prefers-reduced-motion` is non-negotiable: every animation checks this. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** WebGL capability gate — when this fails, the roster IS the experience. */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ?? canvas.getContext("webgl"),
    );
  } catch {
    return false;
  }
}

export const FONTS = {
  display: "/fonts/cinzel.ttf",
  ui: "/fonts/archivo.ttf",
} as const;
