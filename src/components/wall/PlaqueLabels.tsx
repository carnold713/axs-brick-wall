"use client";

import { useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import type { WallApi } from "./api";
import { BRICK_D } from "@/lib/placement";
import { serviceYears, plaqueName } from "@/lib/format";
import { FONTS, type QualityTier } from "./quality";

/**
 * Distance-based LOD for plaque text (§6) — the single most important perf
 * decision in the project. Only bricks near the camera get real SDF text
 * (troika via drei <Text>); far plaques rely on the implied-engraving
 * roughness map baked into the plaque material. The active set re-evaluates
 * every 250ms; meshes outside the set unmount, which disposes their troika
 * resources (memory stability over multi-hour kiosk runs).
 */

const REFRESH_MS = 250;
const TEXT_RADIUS = 15;
const MAX_LABELS: Record<QualityTier, number> = { high: 42, mid: 26, low: 14 };

const Z_TEXT = BRICK_D / 2 + 0.045 + 0.012;

export function PlaqueLabels({
  api,
  tier,
  labelScale = 1,
}: {
  api: WallApi;
  tier: QualityTier;
  labelScale?: number;
}) {
  const { camera } = useThree();
  const sim = api.sim;
  const [active, setActive] = useState<number[]>([]);
  const lastEval = useRef(0);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 1000;
    if (t - lastEval.current < REFRESH_MS) return;
    lastEval.current = t;

    const max = MAX_LABELS[tier];
    const candidates: { i: number; d: number }[] = [];
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < sim.count; i++) {
      if (!sim.isInteractive(i) && !api.pinned.has(i)) continue;
      const dx = sim.cur[i * 3] - cx;
      const dy = sim.cur[i * 3 + 1] - cy;
      const dz = sim.cur[i * 3 + 2] - cz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < TEXT_RADIUS || api.pinned.has(i)) candidates.push({ i, d: api.pinned.has(i) ? -1 : d });
    }
    candidates.sort((a, b) => a.d - b.d);
    const next = candidates.slice(0, max).map((c) => c.i);
    // cheap set-equality check to avoid React churn
    setActive((prev) =>
      prev.length === next.length && prev.every((v, k) => v === next[k]) ? prev : next,
    );
  });

  return (
    <group>
      {active.map((i) => (
        <BrickLabel key={sim.honorees[i].id} api={api} index={i} tier={tier} labelScale={labelScale} />
      ))}
    </group>
  );
}

function BrickLabel({
  api,
  index,
  tier,
  labelScale = 1,
}: {
  api: WallApi;
  index: number;
  tier: QualityTier;
  labelScale?: number;
}) {
  const sim = api.sim;
  const group = useRef<THREE.Group>(null);
  const h = sim.honorees[index];
  const name = plaqueName(h);
  const years = serviceYears(h);
  const [engraved, setEngraved] = useState(() =>
    api.ceremony.active && api.ceremony.index === index ? "" : name,
  );

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const z = sim.cur[index * 3 + 2] + sim.seatZ[index] + sim.hoverAmt[index] * 0.09;
    g.position.set(sim.cur[index * 3], sim.cur[index * 3 + 1], z + Z_TEXT);
    const s = sim.seatScale[index];
    g.scale.setScalar(Math.max(s, 0.0001));
    g.visible = sim.dimCur[index] > 0.4 && s > 0.01;

    // ceremony: the name engraves on letter by letter
    if (api.ceremony.active && api.ceremony.index === index) {
      const n = Math.floor(api.ceremony.engrave * name.length);
      const next = name.slice(0, n);
      if (next !== engraved) setEngraved(next);
    } else if (engraved !== name) {
      setEngraved(name);
    }
  });

  // fit the name to the plaque: Cinzel caps run ~0.74em advance
  const nameSize = Math.min(0.082, 0.76 / (name.length * 0.74)) * labelScale;
  const sdfQuality = tier === "low" ? 2 : 4;

  return (
    <group ref={group}>
      {h.rank && (
        <Text
          font={FONTS.ui}
          fontSize={0.035 * labelScale}
          letterSpacing={0.3}
          color="#e8dfc8"
          anchorX="center"
          anchorY="middle"
          position={[0, 0.115, 0]}
          sdfGlyphSize={32 * sdfQuality}
        >
          {h.rank.toUpperCase()}
        </Text>
      )}
      <Text
        font={FONTS.display}
        fontSize={nameSize}
        letterSpacing={0.12}
        color="#f5edd9"
        anchorX="center"
        anchorY="middle"
        position={[0, h.rank ? 0.022 : 0.04, 0]}
        sdfGlyphSize={32 * sdfQuality}
        outlineWidth={0.0035}
        outlineColor="#2a1f12"
        outlineOpacity={0.85}
      >
        {engraved}
      </Text>
      {years && (
        <Text
          font={FONTS.ui}
          fontSize={0.042 * labelScale}
          letterSpacing={0.22}
          color="#dccfae"
          anchorX="center"
          anchorY="middle"
          position={[0, -0.075, 0]}
          sdfGlyphSize={32 * sdfQuality}
        >
          {years}
        </Text>
      )}
      {/* thin engraved rule */}
      <mesh position={[0, -0.028, -0.002]}>
        <planeGeometry args={[0.5, 0.0035]} />
        <meshBasicMaterial color="#3a2c1a" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}
