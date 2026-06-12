/** Builds a clean, human-readable share slug: "james-r-calloway". */
export function baseSlug(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritics
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "honoree";
}

/** Appends a short discriminator when the base slug is taken. */
export function slugWithSuffix(base: string, attempt: number): string {
  if (attempt === 0) return base;
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}
