import { NextRequest, NextResponse } from "next/server";
import { createHonor, appendHonor, HonorError } from "@/lib/honor";
import { toWallHonoree } from "@/lib/dto";
import { prisma } from "@/lib/db";
import { isBranchKey } from "@/config/branches";

export const dynamic = "force-dynamic";

/**
 * POST /api/donations
 * { mode: "new", firstName, lastName, branch, rank?, serviceStart?,
 *   serviceEnd?, dedication?, donorName?, amountCents, idempotencyKey }
 * { mode: "append", honoreeId, donorName?, amountCents, idempotencyKey }
 *
 * Mock provider at launch: records a PLEDGED donation, no charge.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const idempotencyKey = String(body.idempotencyKey ?? "");
    const amountCents = Number(body.amountCents);
    const donorName = body.donorName == null ? null : String(body.donorName).slice(0, 80);

    let result;
    if (body.mode === "append") {
      result = await appendHonor({
        honoreeId: String(body.honoreeId ?? ""),
        donorName,
        amountCents,
        idempotencyKey,
      });
    } else {
      const branch = String(body.branch ?? "");
      if (!isBranchKey(branch)) {
        return NextResponse.json({ error: "Please choose a branch." }, { status: 400 });
      }
      result = await createHonor({
        firstName: String(body.firstName ?? ""),
        lastName: String(body.lastName ?? ""),
        branch,
        rank: body.rank == null ? null : String(body.rank),
        serviceStart: body.serviceStart == null ? null : Number(body.serviceStart),
        serviceEnd: body.serviceEnd == null ? null : Number(body.serviceEnd),
        dedication: body.dedication == null ? null : String(body.dedication),
        donorName,
        amountCents,
        idempotencyKey,
      });
    }

    const withCount = await prisma.honoree.findUniqueOrThrow({
      where: { id: result.honoree.id },
      include: { _count: { select: { donations: true } } },
    });

    return NextResponse.json({
      honoree: toWallHonoree(withCount),
      donationId: result.donationId,
      testMode: true, // "Test mode — no charge will be made"
    });
  } catch (e) {
    if (e instanceof HonorError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("donation failed", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
