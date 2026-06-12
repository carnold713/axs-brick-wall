export const SITE = {
  name: "The Honor Wall",
  tagline: "A living memorial to those who served.",
  description:
    "Honor a veteran or service member with a bronze plaque on a brick, mortared into a monumental wall that grows with every name.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

/** Donation preset tiers (cents). Names carry the signage register. */
export const DONATION_TIERS = [
  { name: "Honor", amountCents: 2500 },
  { name: "Tribute", amountCents: 10000 },
  { name: "Legacy", amountCents: 50000 },
] as const;

export const DEDICATION_MAX_LENGTH = 140;
