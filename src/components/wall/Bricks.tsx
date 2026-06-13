"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three-stdlib";
import type { WallApi } from "./api";
import { BRICK_W, BRICK_H, BRICK_D } from "@/lib/placement";
import type { QualityTier } from "./quality";
import { brickMaps, brushedBronzeMaps } from "./proceduralTextures";

const VARIANTS = 4;
const PLAQUE_W = 0.84;
const PLAQUE_H = 0.36;
const PLAQUE_D = 0.045;

/** Chamfered brick with baked vertex noise — no two variants read identical. */
function makeBrickGeometry(seed: number, noiseScale: number): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(BRICK_W, BRICK_H, BRICK_D, 2, 0.035);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = (k: number) => {
      const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 17.13 + k * 3.7) * 43758.5453;
      return (v - Math.floor(v)) - 0.5;
    };
    pos.setXYZ(i, x + n(1) * noiseScale, y + n(2) * noiseScale, z + n(3) * noiseScale * 0.6);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Faint horizontal-line roughness texture: far plaques *imply* engraved text. */
function makeImpliedTextTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#b9b9b9";
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = "#8e8e8e";
  // three "lines of text" with ragged word breaks
  const rows = [
    { y: 18, h: 7 },
    { y: 32, h: 5 },
    { y: 44, h: 4 },
  ];
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const row of rows) {
    let x = 18 + rand() * 14;
    while (x < 105) {
      const w = 6 + rand() * 16;
      ctx.fillRect(x, row.y, Math.min(w, 110 - x), row.h);
      x += w + 3 + rand() * 4;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const tmpObj = new THREE.Object3D();
const tmpColor = new THREE.Color();

function hash01(i: number, k: number): number {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function Bricks({
  api,
  tier,
  onSelect,
}: {
  api: WallApi;
  tier: QualityTier;
  onSelect: (index: number) => void;
}) {
  const sim = api.sim;
  const capacity = sim.capacity;

  const { brickMeshes, plaqueMesh, pipMesh } = useMemo(() => {
    const noise = tier === "low" ? 0.005 : 0.013;
    const pbr = brickMaps();
    const brushed = brushedBronzeMaps();
    const brickMeshes: THREE.InstancedMesh[] = [];
    for (let v = 0; v < VARIANTS; v++) {
      const geo = makeBrickGeometry(v + 1, noise);
      // each variant samples the same grain at a different rotation/offset
      const rot = (v * Math.PI) / 2 + 0.3;
      const off = v * 0.37;
      const variantTex = (t: THREE.Texture | undefined) => {
        if (!t || tier === "low") return t ?? null;
        const c = t.clone();
        c.center.set(0.5, 0.5);
        c.rotation = rot;
        c.offset.set(off % 1, (off * 1.7) % 1);
        c.needsUpdate = true;
        return c;
      };
      const mat = new THREE.MeshStandardMaterial({
        map: variantTex(pbr.map),
        normalMap: variantTex(pbr.normalMap),
        roughnessMap: variantTex(pbr.roughnessMap),
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughness: [0.96, 0.88, 0.92, 0.85][v],
        metalness: 0.02,
        envMapIntensity: 0.32,
      });
      const cap = Math.ceil(capacity / VARIANTS);
      const mesh = new THREE.InstancedMesh(geo, mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = tier !== "low";
      mesh.receiveShadow = tier !== "low";
      mesh.frustumCulled = false;
      brickMeshes.push(mesh);
    }

    const plaqueGeo = new THREE.BoxGeometry(PLAQUE_W, PLAQUE_H, PLAQUE_D);
    const plaqueMat = new THREE.MeshStandardMaterial({
      roughness: 0.42,
      metalness: 0.92,
      roughnessMap: makeImpliedTextTexture(),
      normalMap: brushed.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      envMapIntensity: 1.15,
    });
    const plaqueMesh = new THREE.InstancedMesh(plaqueGeo, plaqueMat, capacity);
    plaqueMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    plaqueMesh.frustumCulled = false;
    plaqueMesh.raycast = () => {}; // bricks own the pointer

    const pipGeo = new THREE.BoxGeometry(0.07, 0.07, 0.02);
    const pipMat = new THREE.MeshStandardMaterial({
      roughness: 0.4,
      metalness: 0.3,
      emissiveIntensity: 0.35,
    });
    const pipMesh = new THREE.InstancedMesh(pipGeo, pipMat, capacity);
    pipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pipMesh.frustumCulled = false;
    pipMesh.raycast = () => {};

    return { brickMeshes, plaqueMesh, pipMesh };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capacity, tier]);

  useEffect(() => {
    return () => {
      for (const m of brickMeshes) {
        m.geometry.dispose();
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.map?.dispose();
        mat.normalMap?.dispose();
        mat.roughnessMap?.dispose();
        mat.dispose();
      }
      plaqueMesh.geometry.dispose();
      (plaqueMesh.material as THREE.MeshStandardMaterial).roughnessMap?.dispose();
      (plaqueMesh.material as THREE.MeshStandardMaterial).normalMap?.dispose();
      (plaqueMesh.material as THREE.Material).dispose();
      pipMesh.geometry.dispose();
      (pipMesh.material as THREE.Material).dispose();
    };
  }, [brickMeshes, plaqueMesh, pipMesh]);

  const lastVersion = useRef(-1);

  useFrame((_, dt) => {
    const dirty = sim.tick(Math.min(dt, 0.1)) || lastVersion.current !== sim.version;
    if (!dirty) return;
    lastVersion.current = sim.version;

    const n = sim.count;
    for (let v = 0; v < VARIANTS; v++) {
      brickMeshes[v].count = Math.max(0, Math.ceil((n - v) / VARIANTS));
    }
    plaqueMesh.count = n;
    pipMesh.count = n;

    for (let i = 0; i < n; i++) {
      const v = i % VARIANTS;
      const slot = (i / VARIANTS) | 0;
      const mesh = brickMeshes[v];

      const x = sim.cur[i * 3];
      const y = sim.cur[i * 3 + 1];
      const zBase = sim.cur[i * 3 + 2];
      const z = zBase + sim.seatZ[i] + sim.hoverAmt[i] * 0.09;
      // receded bricks vanish as they sink into the mortar bed (slab front at
      // -0.13): fully gone before they could poke out past the slab's edges
      const sink = THREE.MathUtils.clamp((zBase + 0.52) / 0.18, 0, 1);
      const seat = sim.seatScale[i] * sink;
      const dim = sim.dimCur[i];

      tmpObj.position.set(x, y, z);
      tmpObj.rotation.set(0, 0, (hash01(i, 3) - 0.5) * 0.02);
      const jx = 1 + (hash01(i, 4) - 0.5) * 0.03;
      const jy = 1 + (hash01(i, 5) - 0.5) * 0.05;
      tmpObj.scale.set(jx * seat, jy * seat, seat);
      tmpObj.updateMatrix();
      mesh.setMatrixAt(slot, tmpObj.matrix);

      const lit = 0.32 + 0.68 * dim;
      tmpColor.setRGB(
        sim.brickColor[i * 3] * lit,
        sim.brickColor[i * 3 + 1] * lit,
        sim.brickColor[i * 3 + 2] * lit,
      );
      mesh.setColorAt(slot, tmpColor);

      // plaque sits proud of the brick face, raised further on hover
      tmpObj.position.set(x, y, z + BRICK_D / 2 + PLAQUE_D / 2 + 0.004);
      tmpObj.rotation.set(0, 0, 0);
      tmpObj.scale.setScalar(seat);
      tmpObj.updateMatrix();
      plaqueMesh.setMatrixAt(i, tmpObj.matrix);
      const plit = 0.18 + 0.82 * dim + sim.hoverAmt[i] * 0.25;
      tmpColor.setRGB(
        sim.plaqueColor[i * 3] * plit,
        sim.plaqueColor[i * 3 + 1] * plit,
        sim.plaqueColor[i * 3 + 2] * plit,
      );
      plaqueMesh.setColorAt(i, tmpColor);

      // branch pip in the plaque corner — branches readable in the ALL view
      tmpObj.position.set(
        x + PLAQUE_W / 2 - 0.085,
        y - PLAQUE_H / 2 + 0.085,
        z + BRICK_D / 2 + PLAQUE_D + 0.006,
      );
      tmpObj.scale.setScalar(seat);
      tmpObj.updateMatrix();
      pipMesh.setMatrixAt(i, tmpObj.matrix);
      const pl = (0.25 + 0.75 * dim) * 0.55; // quiet inlay, not a sticker
      tmpColor.setRGB(
        sim.pipColor[i * 3] * pl,
        sim.pipColor[i * 3 + 1] * pl,
        sim.pipColor[i * 3 + 2] * pl,
      );
      pipMesh.setColorAt(i, tmpColor);
    }

    for (const m of [...brickMeshes, plaqueMesh, pipMesh]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });

  const indexFromEvent = (v: number, e: ThreeEvent<PointerEvent | MouseEvent>) => {
    if (e.instanceId === undefined) return null;
    const i = e.instanceId * VARIANTS + v;
    if (i >= sim.count || !sim.isInteractive(i)) return null;
    return i;
  };

  return (
    <group>
      {brickMeshes.map((mesh, v) => (
        <primitive
          key={v}
          object={mesh}
          onPointerMove={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            api.setHover(indexFromEvent(v, e));
          }}
          onPointerOut={() => api.setHover(null)}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            const i = indexFromEvent(v, e);
            if (i !== null) onSelect(i);
          }}
        />
      ))}
      <primitive object={plaqueMesh} />
      <primitive object={pipMesh} />
    </group>
  );
}
