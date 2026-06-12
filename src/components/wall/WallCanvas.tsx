"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import type { WallApi } from "./api";
import type { QualityTier } from "./quality";
import type { WallFilter } from "@/config/branches";
import { Bricks } from "./Bricks";
import { PlaqueLabels } from "./PlaqueLabels";
import { Medallion } from "./Medallion";
import { Environment3D } from "./Environment3D";
import { CeremonyFX } from "./CeremonyFX";
import { CameraRig } from "./CameraRig";

export function WallCanvas({
  api,
  tier,
  filter,
  reducedMotion,
  interactive = true,
  labelScale = 1,
  onSelect,
  onReady,
}: {
  api: WallApi;
  tier: QualityTier;
  filter: WallFilter;
  reducedMotion: boolean;
  interactive?: boolean;
  labelScale?: number;
  onSelect: (index: number) => void;
  onReady?: () => void;
}) {
  return (
    <Canvas
      dpr={tier === "low" ? [1, 1.5] : tier === "mid" ? [1, 1.75] : [1, 2]}
      shadows={tier === "high"}
      camera={{ fov: 42, near: 0.1, far: 400, position: [0, 5.5, 34] }}
      gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={() => onReady?.()}
    >
      <Suspense fallback={null}>
        <Environment3D filter={filter} tier={tier} reducedMotion={reducedMotion} />
        <Bricks api={api} tier={tier} onSelect={onSelect} />
        <PlaqueLabels api={api} tier={tier} labelScale={labelScale} />
        <Medallion filter={filter} reducedMotion={reducedMotion} />
        <CeremonyFX api={api} />
        <CameraRig api={api} interactive={interactive} />
      </Suspense>
    </Canvas>
  );
}
