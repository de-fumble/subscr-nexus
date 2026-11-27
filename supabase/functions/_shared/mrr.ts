// Monthly recurring revenue: what active subscriptions bring in per month.
//
// Each subscription is converted to its monthly equivalent from its billing
// interval, so a ₦120,000 yearly plan adds ₦10,000, not ₦120,000.
// Shared by the organisation's analytics and the Core Panel so both agree.

/** How many times a subscription bills in an average month (365 days / 12) */
const CHARGES_PER_MONTH: Record<string, number> = {
  hourly: (365 * 24) / 12, // 730
  daily: 365 / 12, // ≈ 30.42
  weekly: 52 / 12, // ≈ 4.33
  monthly: 1,
  quarterly: 1 / 3,
  biannually: 1 / 6,
  annually: 1 / 12,
  yearly: 1 / 12,
};

/** A subscription's price converted to a monthly amount. Unknown intervals count as monthly. */
export function monthlyEquivalent(price: number, interval: string | null | undefined): number {
  const factor = CHARGES_PER_MONTH[String(interval || "monthly").toLowerCase()] ?? 1;
  return (Number(price) || 0) * factor;
}

/** MRR from (price in Naira, interval) pairs of active subscriptions, rounded to kobo */
export function sumMRR(items: { price: number; interval: string | null | undefined }[]): number {
  const total = items.reduce((sum, item) => sum + monthlyEquivalent(item.price, item.interval), 0);
  return Math.round(total * 100) / 100;
}
