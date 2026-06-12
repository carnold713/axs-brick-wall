import { fetchWall } from "@/lib/dto";
import { WallClient } from "@/components/wall/WallClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const honorees = await fetchWall();
  return <WallClient honorees={honorees} />;
}
