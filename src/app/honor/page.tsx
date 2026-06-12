import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { fetchWall, toWallHonoree } from "@/lib/dto";
import { DonateClient } from "@/components/donate/DonateClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Honor someone",
  description: "Place a bronze plaque on The Honor Wall for someone who served.",
};

/**
 * The donation flow (§9). With ?for=[slug], the flow pre-binds to an existing
 * honoree ("Add to this honor") and skips the name/branch/service steps.
 */
export default async function HonorPage({
  searchParams,
}: {
  searchParams: Promise<{ for?: string }>;
}) {
  const { for: forSlug } = await searchParams;
  const honorees = await fetchWall();

  let appendTo = null;
  if (forSlug) {
    const h = await prisma.honoree.findUnique({
      where: { slug: forSlug },
      include: { _count: { select: { donations: true } } },
    });
    if (h) appendTo = toWallHonoree(h);
  }

  return <DonateClient honorees={honorees} appendTo={appendTo} />;
}
