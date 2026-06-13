import * as THREE from "three";
import gsap from "gsap";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { WallSim } from "./sim";
import type { WallFilter } from "@/config/branches";

/**
 * WallApi — the imperative seam between the DOM layer (HUD, donation flow,
 * presentation mode) and the 3D scene. GSAP is the single motion authority:
 * every scripted camera move and the brick-add ceremony are GSAP timelines,
 * and user input is locked during flights and released after.
 */

export interface CeremonyState {
  active: boolean;
  index: number;
  glow: number; // 0..1 mortar-glow trace
  engrave: number; // 0..1 letter-by-letter progress
  dust: number; // bumps to 1 at the seat moment, decays in-scene
}

export class WallApi {
  sim: WallSim;
  camera: THREE.PerspectiveCamera | null = null;
  controls: OrbitControlsImpl | null = null;
  reducedMotion = false;
  ceremony: CeremonyState = { active: false, index: -1, glow: 0, engrave: 0, dust: 0 };
  /** Bricks the LOD system must keep labeled regardless of distance. */
  pinned = new Set<number>();
  onHover: ((index: number | null) => void) | null = null;
  private flightTl: gsap.core.Timeline | null = null;

  constructor(sim: WallSim) {
    this.sim = sim;
  }

  register(camera: THREE.PerspectiveCamera, controls: OrbitControlsImpl) {
    this.camera = camera;
    this.controls = controls;
  }

  setHover(i: number | null) {
    if (this.sim.hovered === i) return;
    this.sim.hovered = i;
    this.sim.kick = true;
    this.onHover?.(i);
  }

  /** Toggle branch view. Resolves when the wall has re-dressed itself. */
  setFilter(filter: WallFilter): Promise<void> {
    if (this.sim.filter === filter && !this.sim.transitionActive) return Promise.resolve();
    if (this.reducedMotion) {
      this.sim.filter = filter;
      this.sim.snap();
      return Promise.resolve();
    }
    this.sim.beginTransition(filter);
    return new Promise((resolve) => {
      gsap.to(this.sim.transition, {
        t: 1,
        duration: 1.6,
        ease: "none", // per-brick easing lives in WallSim.tick
        overwrite: true,
        onComplete: resolve,
      });
    });
  }

  private killFlight() {
    this.flightTl?.kill();
    this.flightTl = null;
  }

  private lockControls() {
    if (this.controls) this.controls.enabled = false;
  }

  private releaseControls() {
    if (this.controls) this.controls.enabled = true;
  }

  /** Smooth camera flight to a brick; reduced motion = near-instant cut. */
  flyToBrick(i: number, opts: { duration?: number; distance?: number } = {}): Promise<void> {
    const camera = this.camera;
    const controls = this.controls;
    if (!camera || !controls) return Promise.resolve();
    const [x, y, z] = this.sim.worldPos(i);
    const dist = opts.distance ?? 3.1;
    const camTarget = new THREE.Vector3(x, y, z);
    // approach at a slight angle so the plaque catches the key light
    const camPos = new THREE.Vector3(x * 0.94 + Math.sign(x || 1) * 0.3, y + 0.35, z + dist);
    return this.flyTo(camPos, camTarget, opts.duration ?? 2.0);
  }

  flyTo(pos: THREE.Vector3, target: THREE.Vector3, duration = 2.0): Promise<void> {
    const camera = this.camera;
    const controls = this.controls;
    if (!camera || !controls) return Promise.resolve();
    this.killFlight();
    this.lockControls();
    if (this.reducedMotion) duration = 0.05; // cross-fade-feel cut
    return new Promise((resolve) => {
      const tl = gsap.timeline({
        onComplete: () => {
          this.releaseControls();
          this.flightTl = null;
          resolve();
        },
      });
      tl.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration, ease: "power3.inOut" }, 0);
      tl.to(controls.target, {
        x: target.x,
        y: target.y,
        z: target.z,
        duration,
        ease: "power3.inOut",
        onUpdate: () => controls.update(),
      }, 0);
      this.flightTl = tl;
    });
  }

  /** Pull back to the wide establishing shot for the current view. */
  resetView(duration = 2.2): Promise<void> {
    const bounds = this.sim.litBounds();
    const aspect = this.camera ? this.camera.aspect : 1.6;
    const fovV = ((this.camera?.fov ?? 42) * Math.PI) / 180;
    // fit width and height, with a touch of breathing room
    const distW = (bounds.maxX + 1.5) / (Math.tan(fovV / 2) * aspect);
    const distH = (bounds.maxY / 2 + 2) / Math.tan(fovV / 2);
    const dist = THREE.MathUtils.clamp(Math.max(distW, distH) * 1.04, 11, 95);
    const midY = Math.max(3.0, bounds.maxY * 0.42);
    return this.flyTo(
      new THREE.Vector3(0, midY + 0.4, dist),
      new THREE.Vector3(0, midY, 0),
      duration,
    );
  }

  /**
   * The signature brick-add ceremony (§5): glide to the empty slot, mortar glow
   * traces the rectangle, the brick seats with a soft impulse and dust puff,
   * the plaque engraves letter-by-letter, hold, pull back.
   * Reusable across donor confirmation, deep-link arrival, and presentation.
   */
  async playCeremony(i: number, opts: { holdMs?: number; pullBack?: boolean } = {}): Promise<void> {
    const sim = this.sim;
    const c = this.ceremony;
    c.active = true;
    c.index = i;
    c.glow = 0;
    c.engrave = 0;
    c.dust = 0;
    this.pinned.add(i);
    sim.seatScale[i] = 0;
    sim.kick = true;

    if (this.reducedMotion) {
      // brick-seat becomes a simple fade-in; no flight, no particles
      await this.flyToBrick(i, { duration: 0.05, distance: 3.4 });
      await new Promise<void>((resolve) => {
        gsap.to(sim.seatScale, {
          [i]: 1,
          duration: 0.5,
          ease: "none",
          onUpdate: () => (sim.kick = true),
          onComplete: resolve,
        });
      });
      c.engrave = 1;
      await new Promise((r) => setTimeout(r, opts.holdMs ?? 1800));
      c.active = false;
      this.pinned.delete(i);
      if (opts.pullBack !== false) await this.resetView(0.05);
      return;
    }

    // 1 — glide to the empty slot
    await this.flyToBrick(i, { duration: 2.0, distance: 3.6 });

    await new Promise<void>((resolve) => {
      const tl = gsap.timeline({ onComplete: resolve });

      // 2 — mortar glow traces the rectangle
      tl.to(c, { glow: 1, duration: 0.9, ease: "power2.inOut" });

      // 3 — the brick seats: slides in from proud of the wall, soft thud
      sim.seatZ[i] = 0.6;
      tl.to(sim.seatScale, {
        [i]: 1,
        duration: 0.01,
        onUpdate: () => (sim.kick = true),
      });
      tl.to(sim.seatZ, {
        [i]: 0,
        duration: 0.85,
        ease: "power4.in",
        onUpdate: () => (sim.kick = true),
      });
      // camera impulse + dust puff at the moment of contact
      tl.add(() => {
        c.dust = 1;
      });
      if (this.camera) {
        tl.to(this.camera.position, {
          y: "-=0.045",
          duration: 0.07,
          yoyo: true,
          repeat: 1,
          ease: "power2.out",
        });
      }
      tl.to(c, { glow: 0, duration: 1.4, ease: "power2.out" }, "<");

      // 4 — plaque text engraves on, letter by letter
      tl.to(c, { engrave: 1, duration: 1.6, ease: "none" }, "-=0.9");
    });

    // 5 — hold, then pull back to the wide shot
    await new Promise((r) => setTimeout(r, opts.holdMs ?? 2200));
    c.active = false;
    this.pinned.delete(i);
    if (opts.pullBack !== false) await this.resetView(2.4);
  }
}
