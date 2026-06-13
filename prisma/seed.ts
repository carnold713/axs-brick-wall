/**
 * Seeds ~500 plausible honorees across branches (weighted roughly by real
 * service population) with 1–20 donations each, so the wall is designed
 * against real density. Deterministic PRNG so reseeds are stable.
 */
import { PrismaClient, Branch } from "@prisma/client";
import { placementAt } from "../src/lib/placement";
import { baseSlug } from "../src/lib/slug";

const prisma = new PrismaClient();

// Mulberry32 — small deterministic PRNG
function rng(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20260612);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;

const FIRST = [
  "James", "Robert", "John", "Michael", "William", "David", "Richard", "Joseph",
  "Thomas", "Charles", "Maria", "Daniel", "Matthew", "Anthony", "Mark", "Steven",
  "Andrew", "Paul", "Joshua", "Kenneth", "Kevin", "Brian", "George", "Timothy",
  "Ronald", "Edward", "Jason", "Jeffrey", "Ryan", "Jacob", "Gary", "Nicholas",
  "Eric", "Jonathan", "Larry", "Justin", "Scott", "Brandon", "Frank", "Raymond",
  "Patricia", "Jennifer", "Linda", "Elizabeth", "Barbara", "Susan", "Jessica",
  "Sarah", "Karen", "Lisa", "Nancy", "Betty", "Sandra", "Margaret", "Ashley",
  "Kimberly", "Emily", "Donna", "Michelle", "Carol", "Amanda", "Dorothy",
  "Angela", "Ruth", "Brenda", "Pamela", "Nicole", "Katherine", "Samantha",
  "Christine", "Emma", "Rachel", "Carlos", "Miguel", "Jose", "Luis", "Antonio",
  "Marcus", "Darnell", "Jamal", "Terrence", "Andre", "Hector", "Diego",
  "Wei", "Ming", "Hiroshi", "Kenji", "Raj", "Vikram", "Omar", "Tariq",
] as const;

const LAST = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
  "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
  "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
  "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
  "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill",
  "Flores", "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell",
  "Mitchell", "Carter", "Roberts", "Calloway", "Delgado", "Whitfield", "Okafor",
  "Kowalski", "Reyes", "Brennan", "Sullivan", "McAllister", "Vance", "Holloway",
  "Pemberton", "Ashford", "Castillo", "Donovan", "Eastwood", "Fitzgerald",
] as const;

const RANKS: Record<Branch, readonly string[]> = {
  ARMY: ["PVT", "PFC", "SPC", "CPL", "SGT", "SSG", "SFC", "MSG", "1SG", "SGM", "2LT", "1LT", "CPT", "MAJ", "LTC", "COL"],
  NAVY: ["SN", "PO3", "PO2", "PO1", "CPO", "SCPO", "MCPO", "ENS", "LTJG", "LT", "LCDR", "CDR", "CAPT"],
  MARINES: ["PVT", "PFC", "LCpl", "Cpl", "Sgt", "SSgt", "GySgt", "MSgt", "1stSgt", "SgtMaj", "2ndLt", "1stLt", "Capt", "Maj", "LtCol"],
  AIR_FORCE: ["AB", "Amn", "A1C", "SrA", "SSgt", "TSgt", "MSgt", "SMSgt", "CMSgt", "2d Lt", "1st Lt", "Capt", "Maj", "Lt Col", "Col"],
  COAST_GUARD: ["SN", "PO3", "PO2", "PO1", "CPO", "SCPO", "MCPO", "ENS", "LTJG", "LT", "LCDR", "CDR", "CAPT"],
  SPACE_FORCE: ["Spc1", "Spc2", "Spc3", "Spc4", "Sgt", "TSgt", "MSgt", "SMSgt", "CMSgt", "2d Lt", "1st Lt", "Capt", "Maj"],
};

// At least 200 per branch (placeholder density for design), with a little
// natural variation, interleaved so the ALL view mixes branches evenly.
const PER_BRANCH_MIN = 200;
const PER_BRANCH_JITTER = 60;

const DEDICATIONS = [
  "We miss you at every Sunday dinner.",
  "Thank you for your courage and your kindness.",
  "Forever our hero, forever our guide.",
  "Your watch is over. Rest easy.",
  "For the stories you told and the ones you couldn't.",
  "Served with honor, lived with grace.",
  "Dad, your example still leads us.",
  "From your shipmates — fair winds and following seas.",
  "You taught us what duty looks like.",
  "With gratitude from three generations.",
  "Always faithful, always loved.",
  "In honor of a lifetime of quiet service.",
] as const;

const DONOR_NAMES = [
  "The Calloway Family", "Anonymous", "Your loving daughter", "The Hernandez Family",
  "Your brothers from 2nd Battalion", "Mom & Dad", "The VFW Post 8104",
  "Your grandchildren", "An old friend", "The Delgado Family", "Shipmates of the USS Harland",
] as const;

const CURRENT_YEAR = 2026;
const AMOUNTS = [2500, 2500, 2500, 10000, 10000, 50000, 5000, 7500] as const;

async function main() {
  console.log("Clearing existing data…");
  await prisma.donation.deleteMany();
  await prisma.honoree.deleteMany();

  // build the branch list, then a deterministic shuffle for creation order
  const branchList: Branch[] = [];
  for (const branch of Object.values(Branch)) {
    const n = PER_BRANCH_MIN + Math.floor(rand() * PER_BRANCH_JITTER);
    for (let i = 0; i < n; i++) branchList.push(branch);
  }
  for (let i = branchList.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [branchList[i], branchList[j]] = [branchList[j], branchList[i]];
  }

  const COUNT = branchList.length;
  const usedSlugs = new Set<string>();
  console.log(`Seeding ${COUNT} honorees (≥${PER_BRANCH_MIN} per branch)…`);

  for (let i = 0; i < COUNT; i++) {
    const firstName = pick(FIRST);
    const lastName = pick(LAST);
    const branch = branchList[i];

    let slug = baseSlug(firstName, lastName);
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug(firstName, lastName)}-${Math.floor(rand() * 9000 + 1000)}`;
    }
    usedSlugs.add(slug);

    const hasYears = chance(0.85);
    const serviceStart = hasYears ? 1945 + Math.floor(rand() * 75) : null;
    const stillServing = serviceStart != null && serviceStart > 2010 && chance(0.3);
    const serviceEnd =
      serviceStart == null || stillServing
        ? null
        : Math.min(serviceStart + 2 + Math.floor(rand() * 28), CURRENT_YEAR);

    const { row, col } = placementAt(i);
    // Stagger createdAt over the last 18 months so the "new bronze" lerp and
    // recency-biased presentation selection have real data to chew on.
    const createdAt = new Date(Date.now() - Math.floor(rand() * 540) * 86400000);

    const donationCount = chance(0.7) ? 1 : 1 + Math.floor(rand() * 19);
    await prisma.honoree.create({
      data: {
        slug,
        firstName,
        lastName,
        branch,
        rank: chance(0.75) ? pick(RANKS[branch]) : null,
        serviceStart,
        serviceEnd,
        dedication: chance(0.55) ? pick(DEDICATIONS) : null,
        brickRow: row,
        brickCol: col,
        createdAt,
        donations: {
          create: Array.from({ length: donationCount }, (_, d) => ({
            donorName: chance(0.6) ? pick(DONOR_NAMES) : null,
            amountCents: pick(AMOUNTS),
            status: "PLEDGED",
            provider: "mock",
            providerRef: `seed_${i}_${d}`,
            // later donations trail the brick's creation, but never sit in the future
            createdAt: new Date(
              Math.min(
                createdAt.getTime() + d * 86400000 * Math.floor(rand() * 20),
                Date.now() - 60000,
              ),
            ),
          })),
        },
      },
    });
    if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/${COUNT}`);
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
