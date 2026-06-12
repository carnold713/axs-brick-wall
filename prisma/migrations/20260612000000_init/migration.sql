-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Branch" AS ENUM ('ARMY', 'NAVY', 'MARINES', 'AIR_FORCE', 'COAST_GUARD', 'SPACE_FORCE');

-- CreateTable
CREATE TABLE "Honoree" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "branch" "Branch" NOT NULL,
    "serviceStart" INTEGER,
    "serviceEnd" INTEGER,
    "rank" TEXT,
    "dedication" VARCHAR(140),
    "brickRow" INTEGER NOT NULL,
    "brickCol" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Honoree_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Donation" (
    "id" TEXT NOT NULL,
    "honoreeId" TEXT NOT NULL,
    "donorName" TEXT,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Honoree_slug_key" ON "Honoree"("slug");

-- CreateIndex
CREATE INDEX "Honoree_lastName_idx" ON "Honoree"("lastName");

-- CreateIndex
CREATE INDEX "Honoree_branch_createdAt_idx" ON "Honoree"("branch", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Honoree_brickRow_brickCol_key" ON "Honoree"("brickRow", "brickCol");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_idempotencyKey_key" ON "Donation"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Donation_createdAt_idx" ON "Donation"("createdAt");

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_honoreeId_fkey" FOREIGN KEY ("honoreeId") REFERENCES "Honoree"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

