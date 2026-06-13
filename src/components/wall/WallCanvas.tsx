"use client";

import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { EffectComposer, N8AO, Bloom, Vignette } from "@react-three/postprocessing";
import type { WallApi } from "./api";
import type { QualityTier } from "./quality";
import type { WallFilter } from "@/config/branches";
import { Bricks } from "./Bricks";
import { MortarWall } from "./MortarWall";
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
      shadows={tier === "low" ? false : "soft"}
      camera={{ fov: 42, near: 0.1, far: 400, position: [0, 5.5, 34] }}
      gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.12;
      }}
    >
      <Suspense fallback={null}>
        <Environment3D filter={filter} tier={tier} reducedMotion={reducedMotion} />
        <MortarWall api={api} />
        <Bricks api={api} tier={tier} onSelect={onSelect} />
        <PlaqueLabels api={api} tier={tier} labelScale={labelScale} />
        <Medallion filter={filter} reducedMotion={reducedMotion} />
        <CeremonyFX api={api} />
        <CameraRig api={api} interactive={interactive} />
        {/* fires only after Suspense resolves (HDRI loaded, rig registered) */}
        <SceneReady onReady={onReady} />
        {tier === "high" && (
          /* screen-space GI approximation: ground-truth AO + a breath of bloom */
          <EffectComposer multisampling={4}>
            <N8AO
              aoRadius={0.9}
              intensity={2.6}
              distanceFalloff={1.2}
              quality="medium"
              halfRes
            />
            <Bloom mipmapBlur intensity={0.16} luminanceThreshold={0.92} luminanceSmoothing={0.18} />
            <Vignette eskil={false} offset={0.18} darkness={0.62} />
          </EffectComposer>
        )}
      </Suspense>
    </Canvas>
  );
}

function SceneReady({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
