"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { useFrame, useThree } from "@react-three/fiber";
import { MeshReflectorMaterial, Environment } from "@react-three/drei";
import { themeFor, type WallFilter } from "@/config/branches";
import type { QualityTier } from "./quality";
import { pavingMaps } from "./proceduralTextures";

/**
 * The Plaza at Dusk: HDRI image-based lighting (real reflections in the
 * bronze), gradient sky dome, fog falloff, a warm key light raking across the
 * brick face, stone paving (reflective on the high tier), and dust motes in
 * the light. Branch toggles cross-fade lighting temperature, sky, and fog —
 * ambient, never loud.
 */
export function Environment3D({
  filter,
  tier,
  reducedMotion,
}: {
  filter: WallFilter;
  tier: QualityTier;
  reducedMotion: boolean;
}) {
  const { scene } = useThree();
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);

  const skyUniforms = useMemo(
    () => ({
      topColor: { value: new THREE.Color(themeFor("ALL").scene.skyHigh) },
      bottomColor: { value: new THREE.Color(themeFor("ALL").scene.skyLow) },
      offset: { value: 8 },
      exponent: { value: 0.7 },
    }),
    [],
  );

  const paving = useMemo(() => pavingMaps(), []);
  useEffect(() => {
    const repeat = 44;
    for (const t of [paving.map!, paving.normalMap, paving.roughnessMap!]) {
      t.repeat.set(repeat, repeat);
    }
    return () => {
      paving.map?.dispose();
      paving.normalMap.dispose();
      paving.roughnessMap?.dispose();
    };
  }, [paving]);

  const fog = useMemo(() => new THREE.Fog(themeFor("ALL").scene.fog, 26, 130), []);
  useEffect(() => {
    scene.fog = fog;
    // IBL contribution: the HDRI fills shadows like bounced light
    scene.environmentIntensity = tier === "low" ? 0.5 : 0.62;
    return () => {
      scene.fog = null;
      scene.environmentIntensity = 1;
    };
  }, [scene, fog, tier]);

  // Theme cross-fade — lighting re-dresses itself for a different ceremony
  useEffect(() => {
    const t = themeFor(filter).scene;
    const dur = reducedMotion ? 0.1 : 1.6;
    const tweens: gsap.core.Tween[] = [];
    const toColor = (c: THREE.Color, hex: string) => {
      const target = new THREE.Color(hex);
      tweens.push(gsap.to(c, { r: target.r, g: target.g, b: target.b, duration: dur, ease: "sine.inOut" }));
    };
    toColor(skyUniforms.topColor.value, t.skyHigh);
    toColor(skyUniforms.bottomColor.value, t.skyLow);
    toColor(fog.color, t.fog);
    if (keyRef.current) toColor(keyRef.current.color, t.keyLight);
    if (rimRef.current) toColor(rimRef.current.color, themeFor(filter).secondary);
    return () => tweens.forEach((tw) => tw.kill());
  }, [filter, fog, skyUniforms, reducedMotion]);

  return (
    <group>
      {/* HDRI environment — lighting only; the sky dome stays ours */}
      <Environment files="/hdri/dusk_1k.hdr" />

      {/* sky dome */}
      <mesh>
        <sphereGeometry args={[180, 24, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vWorldPosition;
            void main() {
              vec4 worldPosition = modelMatrix * vec4(position, 1.0);
              vWorldPosition = worldPosition.xyz;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            uniform float offset;
            uniform float exponent;
            varying vec3 vWorldPosition;
            void main() {
              float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
              float f = pow(max(h, 0.0), exponent);
              gl_FragColor = vec4(mix(bottomColor, topColor, f), 1.0);
            }
          `}
        />
      </mesh>

      {/* lighting: IBL ambient + warm key raking across the brick face */}
      <hemisphereLight intensity={0.25} color="#39415a" groundColor="#4a3b28" />
      <directionalLight
        ref={keyRef}
        position={[-9, 9, 12]}
        intensity={1.9}
        color={themeFor("ALL").scene.keyLight}
        castShadow={tier !== "low"}
        shadow-mapSize={tier === "high" ? [2048, 2048] : [1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={24}
        shadow-camera-bottom={-4}
        shadow-camera-far={70}
      />
      <directionalLight ref={rimRef} position={[10, 4, -6]} intensity={0.5} color="#5E7B6A" />
      <pointLight position={[0, 2.6, 5]} intensity={0.5} distance={18} color="#c9a468" />

      {/* plaza floor: stone paving, mirror-damp on the high tier */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[140, 48]} />
        {tier === "high" ? (
          <MeshReflectorMaterial
            blur={[320, 80]}
            resolution={1024}
            mixBlur={1}
            mixStrength={9}
            roughness={0.85}
            depthScale={1.1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.3}
            color="#8d877c"
            map={paving.map}
            normalMap={paving.normalMap}
            normalScale={new THREE.Vector2(0.9, 0.9)}
            roughnessMap={paving.roughnessMap}
            metalness={0.18}
            mirror={0.35}
          />
        ) : (
          <meshStandardMaterial
            color="#9b958c"
            map={paving.map}
            normalMap={paving.normalMap}
            normalScale={new THREE.Vector2(0.9, 0.9)}
            roughnessMap={paving.roughnessMap}
            roughness={1}
            metalness={0.05}
          />
        )}
      </mesh>

      {tier !== "low" && !reducedMotion && <DustMotes />}
    </group>
  );
}

/** Floating dust motes catching the key light. */
function DustMotes({ count = 260 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 10;
      positions[i * 3 + 2] = 1 + Math.random() * 14;
      speeds[i] = 0.05 + Math.random() * 0.16;
    }
    return { positions, speeds };
  }, [count]);

  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) + speeds[i] * dt;
      if (y > 10) y = 0;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.04);
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        color="#e8c896"
        transparent
        opacity={0.45}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
