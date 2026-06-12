import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { toWallHonoree } from "@/lib/dto";
import { RosterClient } from "@/components/roster/RosterClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Roster",
  description: "Every name on The Honor Wall, in one ledger.",
};

export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const rows = await prisma.honoree.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 200,
    include: { _count: { select: { donations: true } } },
  });
  return <RosterClient initial={rows.map(toWallHonoree)} initialQuery={q ?? ""} />;
}
