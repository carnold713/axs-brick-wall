import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { fetchWall } from "@/lib/dto";
import { serviceYears } from "@/lib/format";
import { BRANCHES, type BranchKey } from "@/config/branches";
import { WallClient } from "@/components/wall/WallClient";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const h = await prisma.honoree.findUnique({ where: { slug } });
  if (!h) return {};
  const name = `${h.firstName} ${h.lastName}`;
  const years = serviceYears(h);
  const branch = BRANCHES[h.branch as BranchKey].name;
  const description = [`A plaque on The Honor Wall`, branch, years].filter(Boolean).join(" · ");
  return {
    title: `In honor of ${name}`,
    description,
    openGraph: {
      title: `In honor of ${name}`,
      description,
      images: [{ url: `/og/${slug}`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/**
 * Share deep link (§8): loads the wall pre-filtered to the honoree's branch,
 * flies the camera to their brick, and opens the detail panel.
 */
export default async function WallSlugPage({ params }: Props) {
  const { slug } = await params;
  const honoree = await prisma.honoree.findUnique({ where: { slug } });
  if (!honoree) notFound();

  const honorees = await fetchWall();
  return (
    <WallClient
      honorees={honorees}
      focusSlug={slug}
      initialFilter={honoree.branch as BranchKey}
    />
  );
}
