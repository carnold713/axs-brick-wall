import { ImageResponse } from "next/og";
import { prisma } from "@/lib/db";
import { BRANCHES, type BranchKey } from "@/config/branches";
import { serviceYears } from "@/lib/format";

export const dynamic = "force-dynamic";

let cinzelData: ArrayBuffer | null = null;
async function loadCinzel(origin: string): Promise<ArrayBuffer | null> {
  if (cinzelData) return cinzelData;
  try {
    // static instance — satori can't parse variable TTFs (the 3D layer uses the variable file)
    const res = await fetch(new URL("/fonts/cinzel-static.ttf", origin));
    if (!res.ok) return null;
    cinzelData = await res.arrayBuffer();
    return cinzelData;
  } catch {
    return null;
  }
}

/**
 * OG image per honoree (§8): a rendered plaque card — name, branch theme,
 * years — so shares look beautiful in messages and social.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const h = await prisma.honoree.findUnique({ where: { slug } });
  if (!h) return new Response("Not found", { status: 404 });

  const theme = BRANCHES[h.branch as BranchKey];
  const years = serviceYears(h);
  const name = `${h.firstName} ${h.lastName}`.toUpperCase();
  const cinzel = await loadCinzel(new URL(req.url).origin);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(160deg, #232B3A 0%, #16181C 70%)",
          fontFamily: cinzel ? "Cinzel" : "serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "64px 96px",
            borderRadius: 12,
            background: "linear-gradient(165deg, #4e3f28 0%, #3a2f1f 55%, #2c2417 100%)",
            border: `2px solid ${theme.secondary}`,
            boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
            maxWidth: 1000,
          }}
        >
          <div
            style={{
              fontSize: 26,
              letterSpacing: 12,
              color: theme.secondary,
              marginBottom: 18,
            }}
          >
            {theme.name.toUpperCase()}
          </div>
          {h.rank && (
            <div style={{ fontSize: 30, letterSpacing: 10, color: "#f1ebddcc", marginBottom: 6 }}>
              {h.rank.toUpperCase()}
            </div>
          )}
          <div
            style={{
              fontSize: name.length > 20 ? 64 : 84,
              letterSpacing: 8,
              color: "#F1EBDD",
              textAlign: "center",
            }}
          >
            {name}
          </div>
          {years && (
            <div style={{ fontSize: 34, letterSpacing: 14, color: "#f1ebddbb", marginTop: 14 }}>
              {years}
            </div>
          )}
          <div
            style={{
              width: 360,
              height: 2,
              background: "#f1ebdd55",
              marginTop: 34,
              marginBottom: 26,
            }}
          />
          <div style={{ fontSize: 24, letterSpacing: 8, color: "#C9C2B4" }}>
            THE HONOR WALL
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: cinzel
        ? [{ name: "Cinzel", data: cinzelData!, weight: 500 as const, style: "normal" as const }]
        : undefined,
    },
  );
}
