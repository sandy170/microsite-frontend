export function formatWeddingDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "Wedding date coming soon";
  const date = new Date(isoDate);
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
  })
    .format(date)
    .replace(",", "");
  const year = new Intl.DateTimeFormat("en-US", { year: "numeric" }).format(date);
  return `${monthDay} • ${year}`;
}
