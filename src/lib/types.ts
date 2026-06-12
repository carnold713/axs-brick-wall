import type { BranchKey } from "@/config/branches";

/** The shape the wall, roster, and presentation mode all consume. */
export interface WallHonoree {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  branch: BranchKey;
  rank: string | null;
  serviceStart: number | null;
  serviceEnd: number | null;
  dedication: string | null;
  brickRow: number;
  brickCol: number;
  createdAt: string; // ISO — drives "new bronze" tint lerp
  donorCount: number;
}

/** SSE payload pushed to presentation mode when a donation completes. */
export interface HonorEvent {
  type: "honor";
  honoree: WallHonoree;
  donorName: string | null;
  donationId: string;
  /** True when this donation created the brick (vs. appended to it). */
  isNewBrick: boolean;
}
