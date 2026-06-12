"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { WallApi } from "./api";
import { BRICK_W, BRICK_H, BRICK_D } from "@/lib/placement";

/**
 * Brick-add ceremony effects: the mortar glow tracing the empty slot and the
 * dust puff when the brick seats. Driven entirely by api.ceremony, which the
 * GSAP ceremony timeline in WallApi animates.
 */
export function CeremonyFX({ api }: { api: WallApi }) {
  const glowRef = useRef<THREE.Mesh>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const outline = useMemo(() => {
    // a thin rectangular frame, slightly larger than a brick
    const w = BRICK_W + 0.12;
    const h = BRICK_H + 0.12;
    const t = 0.05;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(w / 2, h / 2);
    shape.lineTo(-w / 2, h / 2);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w / 2 + t, -h / 2 + t);
    hole.lineTo(w / 2 - t, -h / 2 + t);
    hole.lineTo(w / 2 - t, h / 2 - t);
    hole.lineTo(-w / 2 + t, h / 2 - t);
    hole.closePath();
    shape.holes.push(hole);
    return new THREE.ShapeGeometry(shape);
  }, []);

  // dust puff particles
  const DUST_N = 70;
  const dust = useRef<THREE.Points>(null);
  const dustState = useRef({ life: 0, vel: new Float32Array(DUST_N * 3) });
  const dustPositions = useMemo(() => new Float32Array(DUST_N * 3), []);
  const prevDustTrigger = useRef(0);

  useFrame((_, dt) => {
    const c = api.ceremony;
    const sim = api.sim;

    if (glowRef.current && glowMat.current) {
      const visible = c.active && c.index >= 0;
      glowRef.current.visible = visible && c.glow > 0.01;
      if (visible) {
        const [x, y, z] = sim.worldPos(c.index);
        glowRef.current.position.set(x, y, z + BRICK_D / 2 + 0.01);
        glowMat.current.opacity = c.glow * 0.9;
      }
      if (lightRef.current) {
        lightRef.current.visible = visible;
        if (visible) {
          const [x, y, z] = sim.worldPos(c.index);
          lightRef.current.position.set(x, y, z + 1.4);
          lightRef.current.intensity = c.glow * 2.2 + dustState.current.life * 3;
        }
      }
    }

    // dust trigger: api sets c.dust = 1 at the seat moment
    if (c.dust > prevDustTrigger.current && c.index >= 0) {
      const [x, y, z] = sim.worldPos(c.index);
      const st = dustState.current;
      st.life = 1;
      for (let i = 0; i < DUST_N; i++) {
        dustPositions[i * 3] = x + (Math.random() - 0.5) * BRICK_W;
        dustPositions[i * 3 + 1] = y + (Math.random() - 0.5) * BRICK_H;
        dustPositions[i * 3 + 2] = z + BRICK_D / 2 + 0.05;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random() * 1.1;
        st.vel[i * 3] = Math.cos(a) * sp;
        st.vel[i * 3 + 1] = Math.abs(Math.sin(a)) * sp * 0.6 + 0.2;
        st.vel[i * 3 + 2] = 0.3 + Math.random() * 0.5;
      }
      if (dust.current) {
        (dust.current.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
      c.dust = 0;
    }
    prevDustTrigger.current = c.dust;

    const st = dustState.current;
    if (st.life > 0 && dust.current) {
      st.life = Math.max(0, st.life - dt * 0.9);
      const pos = dust.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < DUST_N; i++) {
        pos.setX(i, pos.getX(i) + st.vel[i * 3] * dt);
        pos.setY(i, pos.getY(i) + st.vel[i * 3 + 1] * dt);
        pos.setZ(i, pos.getZ(i) + st.vel[i * 3 + 2] * dt);
        st.vel[i * 3 + 1] -= dt * 1.2; // gravity
      }
      pos.needsUpdate = true;
      (dust.current.material as THREE.PointsMaterial).opacity = st.life * 0.7;
      dust.current.visible = true;
    } else if (dust.current) {
      dust.current.visible = false;
    }
  });

  return (
    <group>
      <mesh ref={glowRef} geometry={outline} visible={false}>
        <meshBasicMaterial
          ref={glowMat}
          color="#ffce8a"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <pointLight ref={lightRef} visible={false} distance={6} color="#ffd9a0" intensity={0} />
      <points ref={dust} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.06}
          color="#d9c6a4"
          transparent
          opacity={0}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
