import { Prisma, type Branch, type Honoree } from "@prisma/client";
import { prisma } from "@/lib/db";
import { baseSlug, slugWithSuffix } from "@/lib/slug";
import { placementAt } from "@/lib/placement";
import { moderateDedication } from "@/lib/moderation";
import { getPaymentProvider } from "@/payments";

export interface NewHonorInput {
  firstName: string;
  lastName: string;
  branch: Branch;
  rank?: string | null;
  serviceStart?: number | null;
  serviceEnd?: number | null;
  dedication?: string | null;
  donorName?: string | null;
  amountCents: number;
  idempotencyKey: string;
}

export interface AppendHonorInput {
  honoreeId: string;
  donorName?: string | null;
  amountCents: number;
  idempotencyKey: string;
}

const CURRENT_YEAR = new Date().getFullYear();

function validateCommon(amountCents: number, idempotencyKey: string) {
  if (!Number.isInteger(amountCents) || amountCents < 100 || amountCents > 5_000_000) {
    throw new HonorError("Please choose an amount between $1 and $50,000.");
  }
  if (!idempotencyKey || idempotencyKey.length < 8) {
    throw new HonorError("Missing idempotency key.");
  }
}

export class HonorError extends Error {}

function validateYears(start?: number | null, end?: number | null) {
  if (start != null && (start < 1900 || start > CURRENT_YEAR)) {
    throw new HonorError("Service start year looks out of range.");
  }
  if (end != null) {
    if (start == null) throw new HonorError("Service end year requires a start year.");
    if (end < start || end > CURRENT_YEAR) throw new HonorError("Service years look out of range.");
  }
}

/**
 * Creates an honoree + first donation. The brick slot is assigned server-side
 * from the global creation count and never changes. The unique constraint on
 * (brickRow, brickCol) plus retry makes concurrent creation safe, and the
 * unique idempotencyKey makes a double-click return the same brick.
 */
export async function createHonor(input: NewHonorInput): Promise<{ honoree: Honoree; donationId: string }> {
  validateCommon(input.amountCents, input.idempotencyKey);
  validateYears(input.serviceStart, input.serviceEnd);

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (!firstName || !lastName) throw new HonorError("First and last name are required.");
  if (firstName.length > 60 || lastName.length > 60) throw new HonorError("Names are limited to 60 characters.");
  const rank = input.rank?.trim() || null;
  if (rank && rank.length > 40) throw new HonorError("Rank is limited to 40 characters.");

  const moderated = moderateDedication(input.dedication);
  if (!moderated.ok) throw new HonorError(moderated.reason);
  const donorModerated = moderateDedication(input.donorName);
  if (!donorModerated.ok) throw new HonorError("Please rephrase the donor name.");

  // Idempotency: if this key already produced a donation, return its honoree.
  const existing = await prisma.donation.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { honoree: true },
  });
  if (existing) return { honoree: existing.honoree, donationId: existing.id };

  const payment = await getPaymentProvider().createPayment({
    amountCents: input.amountCents,
    description: `In honor of ${firstName} ${lastName}`,
    idempotencyKey: input.idempotencyKey,
  });

  const slugBase = baseSlug(firstName, lastName);

  // Retry on slot/slug collision under concurrency; placement is recomputed
  // from the fresh count each attempt.
  for (let attempt = 0; attempt < 5; attempt++) {
    const count = await prisma.honoree.count();
    const { row, col } = placementAt(count);
    try {
      const result = await prisma.honoree.create({
        data: {
          slug: slugWithSuffix(slugBase, attempt > 0 ? attempt : 0),
          firstName,
          lastName,
          branch: input.branch,
          rank,
          serviceStart: input.serviceStart ?? null,
          serviceEnd: input.serviceEnd ?? null,
          dedication: moderated.value,
          brickRow: row,
          brickCol: col,
          donations: {
            create: {
              donorName: donorModerated.value,
              amountCents: input.amountCents,
              status: payment.status,
              provider: payment.provider,
              providerRef: payment.providerRef,
              idempotencyKey: input.idempotencyKey,
            },
          },
        },
        include: { donations: true },
      });
      return { honoree: result, donationId: result.donations[0].id };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        // Unique collision on slug, slot, or idempotency key.
        const dup = await prisma.donation.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: { honoree: true },
        });
        if (dup) return { honoree: dup.honoree, donationId: dup.id };
        continue; // slot or slug raced — recompute and retry
      }
      throw e;
    }
  }
  throw new HonorError("The wall is busy right now — please try again.");
}

/** "Add to this honor" — appends a donation to an existing honoree. */
export async function appendHonor(input: AppendHonorInput): Promise<{ honoree: Honoree; donationId: string }> {
  validateCommon(input.amountCents, input.idempotencyKey);

  const donorModerated = moderateDedication(input.donorName);
  if (!donorModerated.ok) throw new HonorError("Please rephrase the donor name.");

  const existing = await prisma.donation.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { honoree: true },
  });
  if (existing) return { honoree: existing.honoree, donationId: existing.id };

  const honoree = await prisma.honoree.findUnique({ where: { id: input.honoreeId } });
  if (!honoree) throw new HonorError("Honoree not found.");

  const payment = await getPaymentProvider().createPayment({
    amountCents: input.amountCents,
    description: `In honor of ${honoree.firstName} ${honoree.lastName}`,
    idempotencyKey: input.idempotencyKey,
  });

  try {
    const donation = await prisma.donation.create({
      data: {
        honoreeId: honoree.id,
        donorName: donorModerated.value,
        amountCents: input.amountCents,
        status: payment.status,
        provider: payment.provider,
        providerRef: payment.providerRef,
        idempotencyKey: input.idempotencyKey,
      },
    });
    return { honoree, donationId: donation.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const dup = await prisma.donation.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { honoree: true },
      });
      if (dup) return { honoree: dup.honoree, donationId: dup.id };
    }
    throw e;
  }
}
