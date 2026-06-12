"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { WallHonoree, HonorEvent } from "@/lib/types";
import { BRANCHES, BRANCH_KEYS, type WallFilter } from "@/config/branches";
import { EMBLEM_CENTER_Y } from "@/lib/placement";
import { useWall } from "@/components/wall/useWall";
import { WallCanvas } from "@/components/wall/WallCanvas";
import { LoadingVeil } from "@/components/wall/LoadingVeil";
import { WallFallback } from "@/components/fallback/WallFallback";

interface LowerThird {
  now: string | null;
  next: string[];
}

const DWELL_MS = 8000;

function displayLine(h: WallHonoree, donorName?: string | null): string {
  const rank = h.rank ? `${h.rank} ` : "";
  const branch = BRANCHES[h.branch].name.replace("United States", "U.S.");
  const from = donorName ? ` — honored by ${donorName}` : "";
  return `${rank}${h.firstName} ${h.lastName} · ${branch}${from}`;
}

/**
 * Presentation mode (§10): a continuous GSAP-driven ceremony — wide drift,
 * branch transitions, plaque close-ups with recency-biased selection — and a
 * live SSE priority queue that interrupts at natural cut points (never
 * mid-flight) to play the full brick-add ceremony for new donations.
 */
export function PresentationClient({ honorees }: { honorees: WallHonoree[] }) {
  const { api, sim, tier, reducedMotion, webgl, filter, setFilter } = useWall(honorees, "ALL");
  const [ready, setReady] = useState(false);
  const [lower, setLower] = useState<LowerThird>({ now: null, next: [] });
  const queueRef = useRef<HonorEvent[]>([]);
  const setFilterRef = useRef(setFilter);
  setFilterRef.current = setFilter;

  // ---- SSE priority queue (auto-reconnect via native EventSource retry) ----
  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    const connect = () => {
      if (closed) return;
      es = new EventSource("/api/stream");
      es.addEventListener("honor", (e) => {
        try {
          const ev: HonorEvent = JSON.parse((e as MessageEvent).data);
          queueRef.current.push(ev);
          setLower((l) => ({ ...l, next: queueRef.current.map((q) => displayLine(q.honoree)) }));
        } catch {
          /* malformed event — skip */
        }
      });
      es.onerror = () => {
        // EventSource retries on its own; recreate only if it gave up entirely
        if (es && es.readyState === EventSource.CLOSED && !closed) {
          es.close();
          setTimeout(connect, 4000);
        }
      };
    };
    connect();
    return () => {
      closed = true;
      es?.close();
    };
  }, []);

  // ---- kiosk hygiene: wake lock, hidden exit, idle cursor ----
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const acquire = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> };
        };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* unsupported or denied — acceptable */
      }
    };
    acquire();
    const onVis = () => {
      if (document.visibilityState === "visible") acquire();
    };
    document.addEventListener("visibilitychange", onVis);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.location.href = "/"; // hidden exit
    };
    window.addEventListener("keydown", onKey);

    let cursorTimer: ReturnType<typeof setTimeout>;
    const hideCursor = () => (document.body.style.cursor = "none");
    const onMove = () => {
      document.body.style.cursor = "";
      clearTimeout(cursorTimer);
      cursorTimer = setTimeout(hideCursor, 3000);
    };
    window.addEventListener("pointermove", onMove);
    cursorTimer = setTimeout(hideCursor, 3000);

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onMove);
      clearTimeout(cursorTimer);
      document.body.style.cursor = "";
      lock?.release().catch(() => {});
    };
  }, []);

  // ---- the director: idle ceremony loop with queue interrupts ----
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const refreshNext = () =>
      setLower((l) => ({ ...l, next: queueRef.current.map((q) => displayLine(q.honoree)) }));

    /** Weighted random with recency bias — new bricks appear sooner. */
    const pickCloseUps = (branch: WallFilter, n: number): number[] => {
      const candidates: { i: number; w: number }[] = [];
      const now = Date.now();
      for (let i = 0; i < sim.count; i++) {
        const h = sim.honorees[i];
        if (branch !== "ALL" && h.branch !== branch) continue;
        if (sim.seatScale[i] < 0.5) continue;
        const ageDays = (now - Date.parse(h.createdAt)) / 86400000;
        candidates.push({ i, w: 1 + 5 * Math.exp(-ageDays / 45) });
      }
      const picks: number[] = [];
      for (let k = 0; k < n && candidates.length > 0; k++) {
        let total = candidates.reduce((s, c) => s + c.w, 0);
        let r = Math.random() * total;
        let idx = 0;
        for (let j = 0; j < candidates.length; j++) {
          r -= candidates[j].w;
          if (r <= 0) {
            idx = j;
            break;
          }
        }
        picks.push(candidates[idx].i);
        candidates.splice(idx, 1);
      }
      return picks;
    };

    /** Natural cut point: drain the live-donation queue before continuing. */
    const cutPoint = async () => {
      while (!cancelled && queueRef.current.length > 0) {
        const ev = queueRef.current.shift()!;
        refreshNext();
        setLower((l) => ({ ...l, now: `Now honoring: ${displayLine(ev.honoree, ev.donorName)}` }));

        let i = sim.indexOf(ev.honoree.id);
        if (ev.isNewBrick && i < 0) {
          if (sim.filter !== "ALL" && sim.filter !== ev.honoree.branch) {
            await setFilterRef.current(ev.honoree.branch);
          }
          i = sim.addHonoree(ev.honoree, { seated: false });
          await api.playCeremony(i, { holdMs: DWELL_MS * 2, pullBack: false });
        } else if (i >= 0) {
          sim.honorees[i] = { ...sim.honorees[i], donorCount: ev.honoree.donorCount };
          api.pinned.add(i);
          await api.flyToBrick(i, { duration: 2.4, distance: 2.6 });
          await sleep(DWELL_MS * 2);
          api.pinned.delete(i);
        }
      }
    };

    const branchCycle: WallFilter[] = ["ALL", ...BRANCH_KEYS];
    let cycleIdx = 0;

    const run = async () => {
      // opening establishing drift
      await api.resetView(reducedMotion ? 0.05 : 4.5);
      await sleep(3000);

      while (!cancelled) {
        await cutPoint();
        if (cancelled) return;

        const branch = branchCycle[cycleIdx % branchCycle.length];
        cycleIdx++;
        // skip branches with no bricks yet — everyone eventually gets screen time
        if (branch !== "ALL" && !sim.honorees.some((h) => h.branch === branch)) continue;

        setLower((l) => ({ ...l, now: null }));
        await setFilterRef.current(branch); // theme transition plays
        await api.resetView(reducedMotion ? 0.05 : 3.0);
        await sleep(4000);
        await cutPoint();
        if (cancelled) return;

        // slow pan across this branch's bricks
        if (!reducedMotion) {
          const ext = Math.min(sim.litExtent(), 26);
          await api.flyTo(new THREE.Vector3(-ext * 0.45, 3.4, 10), new THREE.Vector3(-ext * 0.35, 3.2, 0), 3);
          await api.flyTo(new THREE.Vector3(ext * 0.45, 3.4, 10), new THREE.Vector3(ext * 0.35, 3.2, 0), 11);
        }
        await cutPoint();
        if (cancelled) return;

        // plaque close-ups, legible from across a room
        const picks = pickCloseUps(branch, 3 + (cycleIdx % 2));
        for (const i of picks) {
          if (cancelled) return;
          setLower((l) => ({ ...l, now: displayLine(sim.honorees[i]) }));
          api.pinned.add(i);
          await api.flyToBrick(i, { duration: reducedMotion ? 0.05 : 3.0, distance: 2.5 });
          await sleep(DWELL_MS - 3000);
          api.pinned.delete(i);
          await cutPoint();
        }

        // branch tagline beauty shot
        setLower((l) => ({ ...l, now: null }));
        await api.flyTo(
          new THREE.Vector3(0, EMBLEM_CENTER_Y + 0.6, 7.5),
          new THREE.Vector3(0, EMBLEM_CENTER_Y, 0),
          reducedMotion ? 0.05 : 3.5,
        );
        await sleep(5000);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (webgl === false) return <WallFallback honorees={honorees} />;

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      {webgl && (
        <WallCanvas
          api={api}
          tier={tier}
          filter={filter}
          reducedMotion={reducedMotion}
          interactive={false}
          labelScale={1.4}
          onSelect={() => {}}
          onReady={() => setReady(true)}
        />
      )}
      <LoadingVeil done={ready} />

      {(lower.now || lower.next.length > 0) && (
        <div className="lower-third signage">
          {lower.now && <span className="now">{lower.now}</span>}
          {lower.next.length > 0 && (
            <span className="next">
              Up next: {lower.next[0]}
              {lower.next.length > 1 ? ` (+${lower.next.length - 1} more)` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
