"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { WallApi } from "./api";
import { mortarMaps } from "./proceduralTextures";

/**
 * The mortar bed the bricks are set into. Bricks sit proud of this backing
 * wall; during branch transitions non-matching bricks sink back into it
 * ("recede into the wall plane", §5). The slab breathes with the lit extent
 * of the current view so a small branch never floats on an oversized wall.
 */

const FRONT_Z = -0.13; // brick backs (-0.225) sit inside; receded bricks vanish behind
const DEPTH = 0.6;
const MARGIN_X = 1.4;
const MARGIN_Y = 1.0;

export function MortarWall({ api }: { api: WallApi }) {
  const sim = api.sim;
  const mesh = useRef<THREE.Mesh>(null);
  const size = useRef({ w: 0, h: 0, init: false });

  const { material, mapRepeat } = useMemo(() => {
    const maps = mortarMaps();
    const material = new THREE.MeshStandardMaterial({
      color: "#3e382f", // recessed mortar sits darker than the brick faces
      map: maps.map,
      normalMap: maps.normalMap,
      roughnessMap: maps.roughnessMap,
      roughness: 1,
      metalness: 0.0,
      normalScale: new THREE.Vector2(1.1, 1.1),
      envMapIntensity: 0.25,
    });
    return { material, mapRepeat: [maps.map!, maps.normalMap, maps.roughnessMap!] };
  }, []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const b = sim.litBounds();
    const tw = (b.maxX + MARGIN_X) * 2;
    const th = b.maxY + MARGIN_Y;
    const s = size.current;
    if (!s.init) {
      s.w = tw;
      s.h = th;
      s.init = true;
    } else {
      s.w = THREE.MathUtils.damp(s.w, tw, 2.2, dt);
      s.h = THREE.MathUtils.damp(s.h, th, 2.2, dt);
    }
    m.scale.set(s.w, s.h, 1);
    m.position.set(0, s.h / 2, FRONT_Z - DEPTH / 2);
    // keep the grain at world scale as the slab breathes
    for (const t of mapRepeat) t.repeat.set(s.w / 3.2, s.h / 3.2);
  });

  return (
    <mesh ref={mesh} material={material} receiveShadow castShadow>
      <boxGeometry args={[1, 1, DEPTH]} />
    </mesh>
  );
}
