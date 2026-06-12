import type { WallHonoree } from "@/lib/types";
import { BRANCHES } from "@/config/branches";
import { serviceYears, plaqueName, honoredBy } from "@/lib/format";
import { EmblemSVG } from "@/components/emblem/EmblemSVG";

/** The 2D plaque: fallback experience, roster detail, and OG-image language. */
export function PlaqueCard({ honoree, large }: { honoree: WallHonoree; large?: boolean }) {
  const theme = BRANCHES[honoree.branch];
  const years = serviceYears(honoree);
  return (
    <article className="plaque-card" style={large ? { padding: "2.4rem 2rem 2rem" } : undefined}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "0.5rem" }}>
        <EmblemSVG motif={theme.emblem} size={large ? 54 : 38} color={theme.secondary} strokeWidth={4} />
      </div>
      {honoree.rank && <div className="rank">{honoree.rank}</div>}
      <h3 className="name" style={large ? { fontSize: "1.9rem" } : undefined}>{plaqueName(honoree)}</h3>
      {years && <div className="years">{years}</div>}
      <div className="engraved-rule" />
      {honoree.dedication ? (
        <p className="dedication">“{honoree.dedication}”</p>
      ) : (
        <p className="dedication" style={{ opacity: 0.55 }}>{theme.name}</p>
      )}
      <div className="ui" style={{ marginTop: "0.7rem", fontSize: "0.65rem", letterSpacing: "0.2em", color: theme.secondary, textTransform: "uppercase" }}>
        {honoredBy(honoree.donorCount)}
      </div>
    </article>
  );
}
