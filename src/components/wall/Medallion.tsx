"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { Text, Line } from "@react-three/drei";
import { EMBLEM_MOTIFS } from "@/config/emblems";
import { themeFor, type WallFilter } from "@/config/branches";
import { EMBLEM_CENTER_Y, EMBLEM_COLS, EMBLEM_ROWS, BRICK_W, BRICK_H, MORTAR, BRICK_D } from "@/lib/placement";
import { FONTS } from "./quality";

const SLAB_W = EMBLEM_COLS * (BRICK_W + MORTAR) - MORTAR;
const SLAB_H = EMBLEM_ROWS * (BRICK_H + MORTAR) - MORTAR;
const DISC_R = 0.74;
const DISC_Y = 0.32; // disc center within the slab
const TAGLINE_Y = -0.74;

/**
 * The carved emblem medallion at the wall's center: a stone slab, a bronze
 * disc carrying the stylized motif as engraved line-work, and the branch
 * tagline beneath. On branch toggle the disc morph-swaps (scale down, motif
 * change, scale back with a bloom pulse) and the tagline traces back in.
 */
export function Medallion({ filter, reducedMotion }: { filter: WallFilter; reducedMotion: boolean }) {
  const theme = themeFor(filter);
  const [shown, setShown] = useState(filter);
  const discRef = useRef<THREE.Group>(null);
  const bloomRef = useRef<THREE.MeshBasicMaterial>(null);
  const taglineMat = useRef<THREE.Group>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      setShown(filter);
      return;
    }
    if (reducedMotion) {
      setShown(filter);
      return;
    }
    const disc = discRef.current;
    if (!disc) {
      setShown(filter);
      return;
    }
    const tl = gsap.timeline();
    tl.to(disc.scale, { x: 0.01, y: 0.01, duration: 0.45, ease: "power3.in" });
    tl.to(disc.rotation, { z: -0.5, duration: 0.45, ease: "power3.in" }, 0);
    tl.add(() => setShown(filter));
    tl.to(disc.scale, { x: 1, y: 1, duration: 0.7, ease: "back.out(1.7)" });
    tl.to(disc.rotation, { z: 0, duration: 0.7, ease: "back.out(1.4)" }, "<");
    if (bloomRef.current) {
      tl.fromTo(bloomRef.current, { opacity: 0.55 }, { opacity: 0, duration: 1.1, ease: "power2.out" }, "<");
    }
    // tagline letters trace in
    if (taglineMat.current) {
      tl.fromTo(
        taglineMat.current.scale,
        { x: 0.96 },
        { x: 1, duration: 0.8, ease: "power2.out" },
        "<0.1",
      );
    }
    return () => {
      tl.kill();
    };
  }, [filter, reducedMotion]);

  const shownTheme = themeFor(shown);
  const lines = EMBLEM_MOTIFS[shownTheme.emblem];
  const accent = new THREE.Color(theme.secondary);

  return (
    <group position={[0, EMBLEM_CENTER_Y, 0]}>
      {/* stone slab filling the reserved emblem block */}
      <mesh position={[0, 0, BRICK_D / 2 - 0.1]} castShadow receiveShadow>
        <boxGeometry args={[SLAB_W, SLAB_H, 0.22]} />
        <meshStandardMaterial color="#4a4540" roughness={0.9} metalness={0.04} />
      </mesh>
      {/* bronze frame inset */}
      <mesh position={[0, 0, BRICK_D / 2 + 0.012]}>
        <boxGeometry args={[SLAB_W - 0.18, SLAB_H - 0.18, 0.02]} />
        <meshStandardMaterial color="#2b2620" roughness={0.7} metalness={0.4} />
      </mesh>

      <group ref={discRef} position={[0, DISC_Y, BRICK_D / 2 + 0.05]}>
        {/* bloom pulse behind the disc during morph-swap */}
        <mesh position={[0, 0, -0.012]}>
          <circleGeometry args={[DISC_R * 1.35, 48]} />
          <meshBasicMaterial ref={bloomRef} color={theme.secondary} transparent opacity={0} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[DISC_R, DISC_R, 0.06, 64]} />
          <meshStandardMaterial color="#9a7b4d" roughness={0.34} metalness={0.92} envMapIntensity={1.25} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.005]}>
          <torusGeometry args={[DISC_R * 0.94, 0.018, 12, 72]} />
          <meshStandardMaterial color="#c5a063" roughness={0.26} metalness={0.95} envMapIntensity={1.3} />
        </mesh>
        {/* engraved motif */}
        <group position={[0, 0, 0.045]} scale={DISC_R * 0.82}>
          {lines.map((pts, i) => (
            <Line
              key={`${shown}-${i}`}
              points={pts.map(([x, y]) => [x, y, 0] as [number, number, number])}
              color={accent}
              lineWidth={1.6}
              transparent
              opacity={0.95}
            />
          ))}
        </group>
      </group>

      {/* tagline engraved beneath the medallion */}
      <group ref={taglineMat} position={[0, TAGLINE_Y, BRICK_D / 2 + 0.05]}>
        <Text
          font={FONTS.display}
          fontSize={0.155}
          letterSpacing={0.28}
          color="#e9dfc4"
          anchorX="center"
          anchorY="middle"
          maxWidth={SLAB_W - 0.6}
          textAlign="center"
          outlineWidth={0.004}
          outlineColor="#1c1812"
          outlineOpacity={0.9}
        >
          {shownTheme.tagline.toUpperCase()}
        </Text>
        <Text
          font={FONTS.ui}
          fontSize={0.072}
          letterSpacing={0.42}
          color={theme.secondary}
          anchorX="center"
          anchorY="middle"
          position={[0, -0.24, 0]}
        >
          {shownTheme.name.toUpperCase()}
        </Text>
      </group>
    </group>
  );
}
