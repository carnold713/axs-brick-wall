/**
 * Branch theme registry — the single source of truth for branch identity.
 *
 * ⚠️ Legal note: official DoD branch seals/emblems carry usage restrictions and
 * generally require approval on commercial/fundraising sites. At launch we ship
 * ORIGINAL STYLIZED emblems (abstract motifs, see `emblem`), with the emblem
 * architected as a swappable asset slot (`emblemAsset`) so licensed insignia can
 * drop in later. Taglines may be registered marks — they live only here so they
 * are trivially replaceable.
 */

export type BranchKey =
  | "ARMY"
  | "NAVY"
  | "MARINES"
  | "AIR_FORCE"
  | "COAST_GUARD"
  | "SPACE_FORCE";

export type WallFilter = BranchKey | "ALL";

/** Stylized emblem motifs we own. Rendered procedurally (SVG + 3D medallion). */
export type EmblemMotif =
  | "star" // Army — five-point star abstraction
  | "anchor" // Navy — anchor motif
  | "eagle-chevron" // Marines — chevron/eagle abstraction
  | "wings" // Air Force — delta wing abstraction
  | "helm" // Coast Guard — ship's-helm/rescue ring motif
  | "orbit" // Space Force — orbit/delta motif
  | "laurel"; // ALL — the site's own unified mark

export interface BranchTheme {
  key: BranchKey;
  /** Human-readable name, signage casing. */
  name: string;
  shortName: string;
  /** Primary accent — plaque inlay, lighting key, CTA tint in this view. */
  accent: string;
  /** Secondary accent — metal details, tagline glow. */
  secondary: string;
  /** Display tagline engraved beneath the medallion. Replaceable (see legal note). */
  tagline: string;
  /** Procedural emblem motif used at launch. */
  emblem: EmblemMotif;
  /**
   * Swappable asset slot: when licensed insignia are approved, point this at
   * the asset path (e.g. "/emblems/army.ktx2") and renderers will prefer it.
   */
  emblemAsset: string | null;
  /** Scene dressing for this branch's ceremony. */
  scene: {
    /** Key light color raking across the brick face. */
    keyLight: string;
    /** Low horizon color of the dusk sky gradient. */
    skyLow: string;
    /** High zenith color of the dusk sky gradient. */
    skyHigh: string;
    /** Fog tint for atmospheric depth. */
    fog: string;
  };
}

export const BRANCHES: Record<BranchKey, BranchTheme> = {
  ARMY: {
    key: "ARMY",
    name: "United States Army",
    shortName: "Army",
    accent: "#4B5320",
    secondary: "#FFCC01",
    tagline: "This We'll Defend",
    emblem: "star",
    emblemAsset: null,
    scene: {
      keyLight: "#d8c08a",
      skyLow: "#3a3a26",
      skyHigh: "#14160f",
      fog: "#23241a",
    },
  },
  NAVY: {
    key: "NAVY",
    name: "United States Navy",
    shortName: "Navy",
    accent: "#002A5C",
    secondary: "#C5B358",
    tagline: "Forged by the Sea",
    emblem: "anchor",
    emblemAsset: null,
    scene: {
      keyLight: "#b9c6dd",
      skyLow: "#1d3050",
      skyHigh: "#0a0f1c",
      fog: "#16213a",
    },
  },
  MARINES: {
    key: "MARINES",
    name: "United States Marine Corps",
    shortName: "Marines",
    accent: "#8C1D2F",
    secondary: "#F2C75C",
    tagline: "Semper Fidelis",
    emblem: "eagle-chevron",
    emblemAsset: null,
    scene: {
      keyLight: "#e3b894",
      skyLow: "#4a1f26",
      skyHigh: "#170d10",
      fog: "#2e1a1e",
    },
  },
  AIR_FORCE: {
    key: "AIR_FORCE",
    name: "United States Air Force",
    shortName: "Air Force",
    accent: "#00308F",
    secondary: "#B6BBC2",
    tagline: "Aim High",
    emblem: "wings",
    emblemAsset: null,
    scene: {
      keyLight: "#c2cfe8",
      skyLow: "#22335e",
      skyHigh: "#0a0e1c",
      fog: "#1a2440",
    },
  },
  COAST_GUARD: {
    key: "COAST_GUARD",
    name: "United States Coast Guard",
    shortName: "Coast Guard",
    accent: "#FF7F32",
    secondary: "#003366",
    tagline: "Semper Paratus",
    emblem: "helm",
    emblemAsset: null,
    scene: {
      keyLight: "#f0c9a0",
      skyLow: "#5a3420",
      skyHigh: "#16100c",
      fog: "#33231a",
    },
  },
  SPACE_FORCE: {
    key: "SPACE_FORCE",
    name: "United States Space Force",
    shortName: "Space Force",
    accent: "#1C2951",
    secondary: "#C0C2C9",
    tagline: "Semper Supra",
    emblem: "orbit",
    emblemAsset: null,
    scene: {
      keyLight: "#cdd2e6",
      skyLow: "#1c2547",
      skyHigh: "#070a16",
      fog: "#141b33",
    },
  },
};

/** The "All Branches" view — the site's own unified mark, never a DoD emblem. */
export const ALL_VIEW: Omit<BranchTheme, "key"> & { key: "ALL" } = {
  key: "ALL",
  name: "All Branches",
  shortName: "All",
  accent: "#B08D57", // bronze-500
  secondary: "#5E7B6A", // patina-600
  tagline: "In Honor of All Who Served",
  emblem: "laurel",
  emblemAsset: null,
  scene: {
    keyLight: "#e8c896",
    skyLow: "#232B3A",
    skyHigh: "#101218",
    fog: "#1b2030",
  },
};

export const BRANCH_KEYS = Object.keys(BRANCHES) as BranchKey[];

export function themeFor(filter: WallFilter) {
  return filter === "ALL" ? ALL_VIEW : BRANCHES[filter];
}

export function isBranchKey(v: string): v is BranchKey {
  return v in BRANCHES;
}
