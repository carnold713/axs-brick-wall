import { DEDICATION_MAX_LENGTH } from "@/config/site";

/**
 * Dedication moderation: hard length cap + a profanity pass.
 * Launch policy is auto-filter (reject, ask the donor to rephrase) — an admin
 * review queue is an open question for design sync (§14.4).
 */

// Deliberately small, high-confidence list; matched on word boundaries so
// names like "Scunthorpe" pass. Extend in review, not in components.
const BLOCKLIST = [
  "fuck", "shit", "bitch", "cunt", "asshole", "bastard", "dick", "piss",
  "slut", "whore", "nigger", "nigga", "faggot", "retard", "kike", "spic",
  "chink", "wetback",
];

const pattern = new RegExp(`\\b(${BLOCKLIST.join("|")})\\b`, "i");

export type ModerationResult =
  | { ok: true; value: string | null }
  | { ok: false; reason: string };

export function moderateDedication(input: string | null | undefined): ModerationResult {
  if (input == null) return { ok: true, value: null };
  const trimmed = input.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (trimmed.length > DEDICATION_MAX_LENGTH) {
    return { ok: false, reason: `Dedications are limited to ${DEDICATION_MAX_LENGTH} characters.` };
  }
  if (pattern.test(trimmed)) {
    return { ok: false, reason: "Please rephrase your dedication — it contains language we can't display." };
  }
  return { ok: true, value: trimmed };
}
