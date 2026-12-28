import { nightsBetween } from "./format";

export interface NightPrice {
  date: string;
  price_cents: number;
  available: boolean;
}

// 订单总价 = 入住区间内每晚房价之和 + 一次性清洁费；区间不合法返回 null。
export function totalForRange(
  curve: NightPrice[],
  checkIn: string,
  checkOut: string,
  cleaningFeeCents: number,
): number | null {
  const nights = nightsBetween(checkIn, checkOut);
  if (!Number.isFinite(nights) || nights <= 0) return null;
  const picked = curve.filter((n) => n.date >= checkIn && n.date < checkOut);
  if (picked.length !== nights) return null;
  if (picked.some((n) => !n.available)) return null;
  return picked.reduce((sum, n) => sum + n.price_cents, 0) + cleaningFeeCents;
}

export function rangeHasUnavailable(
  curve: NightPrice[],
  checkIn: string,
  checkOut: string,
): boolean {
  const nights = nightsBetween(checkIn, checkOut);
  if (!Number.isFinite(nights) || nights <= 0) return false;
  const picked = curve.filter((n) => n.date >= checkIn && n.date < checkOut);
  return picked.some((n) => !n.available);
}
