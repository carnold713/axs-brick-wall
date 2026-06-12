"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { WallApi } from "./api";

/**
 * Constrained orbit/dolly (§6): no flying behind the wall, no floor clipping.
 * Smooth-damped; GSAP (via WallApi) owns all scripted moves — user input is
 * locked during flights and released after.
 */
export function CameraRig({ api, interactive = true }: { api: WallApi; interactive?: boolean }) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    const controls = controlsRef.current;
    if (controls) {
      api.register(camera as THREE.PerspectiveCamera, controls);
      // keep the camera (and its orbit) above the plaza floor
      const clampFloor = () => {
        if (camera.position.y < 0.4) camera.position.y = 0.4;
      };
      controls.addEventListener("change", clampFloor);
      return () => controls.removeEventListener("change", clampFloor);
    }
  }, [api, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={interactive}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={80}
      minPolarAngle={Math.PI * 0.32}
      maxPolarAngle={Math.PI * 0.54}
      minAzimuthAngle={-Math.PI * 0.32}
      maxAzimuthAngle={Math.PI * 0.32}
      target={[0, 3, 0]}
    />
  );
}
