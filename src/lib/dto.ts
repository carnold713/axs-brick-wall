import type { Honoree } from "@prisma/client";
import type { WallHonoree } from "@/lib/types";
import type { BranchKey } from "@/config/branches";
import { prisma } from "@/lib/db";

export function toWallHonoree(
  h: Honoree & { _count?: { donations: number } },
): WallHonoree {
  return {
    id: h.id,
    slug: h.slug,
    firstName: h.firstName,
    lastName: h.lastName,
    branch: h.branch as BranchKey,
    rank: h.rank,
    serviceStart: h.serviceStart,
    serviceEnd: h.serviceEnd,
    dedication: h.dedication,
    brickRow: h.brickRow,
    brickCol: h.brickCol,
    createdAt: h.createdAt.toISOString(),
    donorCount: h._count?.donations ?? 1,
  };
}

/** Everything on the wall, in creation order (placement order). */
export async function fetchWall(): Promise<WallHonoree[]> {
  const rows = await prisma.honoree.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { donations: true } } },
  });
  return rows.map(toWallHonoree);
}
