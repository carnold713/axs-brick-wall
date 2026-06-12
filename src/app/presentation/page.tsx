import type { Metadata } from "next";
import { fetchWall } from "@/lib/dto";
import { PresentationLoader } from "@/components/presentation/PresentationLoader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Presentation",
  description: "The Honor Wall, presented as a continuous ceremony.",
  robots: { index: false },
};

/** Fullscreen kiosk experience (§10) — no nav, runs indefinitely. */
export default async function PresentationPage() {
  const honorees = await fetchWall();
  return <PresentationLoader honorees={honorees} />;
}
