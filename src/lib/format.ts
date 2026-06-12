/** Pure formatting helpers shared by server, client, and the 3D scene. */

/** Years line exactly as engraved: "1968–1972", "2014–present", or null. */
export function serviceYears(h: {
  serviceStart: number | null;
  serviceEnd: number | null;
}): string | null {
  if (h.serviceStart == null) return null;
  return `${h.serviceStart}–${h.serviceEnd ?? "present"}`;
}

export function formatDollars(amountCents: number): string {
  return (amountCents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amountCents % 100 === 0 ? 0 : 2,
  });
}

/** "Honored by 14 people" — we show donor count, not dollar figures (§14.1). */
export function honoredBy(count: number): string {
  if (count <= 1) return "Honored by 1 person";
  return `Honored by ${count} people`;
}

export function plaqueName(h: { firstName: string; lastName: string }): string {
  return `${h.firstName} ${h.lastName}`.toUpperCase();
}
