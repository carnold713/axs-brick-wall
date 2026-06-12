import Link from "next/link";
import type { WallHonoree } from "@/lib/types";
import { PlaqueCard } from "./PlaqueCard";

/**
 * When WebGL fails, the roster IS the experience (§6): a handsome 2D plaque
 * card per honoree, semantic and keyboard-navigable. Never a dead end.
 */
export function WallFallback({ honorees }: { honorees: WallHonoree[] }) {
  return (
    <main style={{ maxWidth: 1080, margin: "0 auto", padding: "4rem 1.2rem 5rem" }}>
      <p className="eyebrow" style={{ textAlign: "center" }}>The Honor Wall</p>
      <h1 className="display" style={{ textAlign: "center", fontSize: "1.8rem", margin: "0.4rem 0 0.8rem" }}>
        In Honor of All Who Served
      </h1>
      <p style={{ textAlign: "center", maxWidth: 560, margin: "0 auto 3rem", opacity: 0.85 }}>
        Your device can’t display the 3D wall, but every plaque is here.
        Each one was placed by someone who wanted a name remembered.
      </p>
      <div style={{ textAlign: "center", marginBottom: "3rem" }}>
        <Link href="/honor" className="btn-bronze">Honor someone</Link>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
          gap: "1.2rem",
        }}
      >
        {honorees.map((h) => (
          <Link key={h.id} href={`/wall/${h.slug}`} aria-label={`${h.firstName} ${h.lastName}`}>
            <PlaqueCard honoree={h} />
          </Link>
        ))}
      </div>
    </main>
  );
}
