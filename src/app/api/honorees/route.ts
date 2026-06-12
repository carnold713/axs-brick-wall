import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toWallHonoree } from "@/lib/dto";
import { isBranchKey } from "@/config/branches";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

/**
 * Roster search: GET /api/honorees?q=cal&branch=ARMY&sort=name
 * Server-side, debounced by the client, indexed on lastName.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  const branchParam = params.get("branch") ?? "";
  const sort = params.get("sort") ?? "name";

  const where: Prisma.HonoreeWhereInput = {};
  if (branchParam && isBranchKey(branchParam)) where.branch = branchParam;
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    if (terms.length >= 2) {
      // full-name queries: "james calloway" (and reversed)
      const [a, b] = [terms[0], terms.slice(1).join(" ")];
      where.OR = [
        {
          AND: [
            { firstName: { contains: a, mode: "insensitive" } },
            { lastName: { contains: b, mode: "insensitive" } },
          ],
        },
        {
          AND: [
            { lastName: { contains: a, mode: "insensitive" } },
            { firstName: { contains: b, mode: "insensitive" } },
          ],
        },
        { lastName: { contains: q, mode: "insensitive" } },
      ];
    } else {
      where.OR = [
        { lastName: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { rank: { contains: q, mode: "insensitive" } },
      ];
    }
  }

  const orderBy: Prisma.HonoreeOrderByWithRelationInput[] =
    sort === "date"
      ? [{ createdAt: "desc" }]
      : sort === "branch"
        ? [{ branch: "asc" }, { lastName: "asc" }]
        : [{ lastName: "asc" }, { firstName: "asc" }];

  const rows = await prisma.honoree.findMany({
    where,
    orderBy,
    take: 200,
    include: { _count: { select: { donations: true } } },
  });

  return NextResponse.json({ honorees: rows.map(toWallHonoree) });
}
