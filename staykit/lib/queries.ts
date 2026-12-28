import { query } from "./db";
import type { NightPrice } from "./pricing";
import type { Amenity, ListingRow, Review } from "./listings";
import type { ListingSource } from "./payload";
import type { BookingRecord } from "./bookings";

export async function loadListingRow(id: number): Promise<ListingRow | null> {
  const rows = await query<ListingRow & Record<string, unknown>>(
    `SELECT l.id, l.name, c.name AS city, l.summary, l.long_description, l.rating::float8 AS rating,
            l.review_count, l.cleaning_fee_cents, l.host_name, l.host_since, l.host_response_rate,
            l.house_rules
       FROM listings l JOIN cities c ON c.id = l.city_id
      WHERE l.id = $1 AND l.status = 'published'`,
    [id],
  );
  return rows[0] ?? null;
}

export async function loadAmenities(id: number): Promise<Amenity[]> {
  return query<Amenity & Record<string, unknown>>(
    `SELECT a.code, a.name
       FROM listing_amenities la JOIN amenities a ON a.code = la.code
      WHERE la.listing_id = $1 ORDER BY a.code ASC`,
    [id],
  );
}

export async function loadPriceCurve(id: number): Promise<NightPrice[]> {
  return query<NightPrice & Record<string, unknown>>(
    `SELECT to_char(stay_date, 'YYYY-MM-DD') AS date, price_cents, available
       FROM prices WHERE listing_id = $1 ORDER BY stay_date ASC`,
    [id],
  );
}

export async function loadReviews(id: number, limit = 200): Promise<Review[]> {
  return query<Review & Record<string, unknown>>(
    `SELECT id, author, rating, body, to_char(created_at, 'YYYY-MM-DD') AS created_at
       FROM reviews WHERE listing_id = $1
      ORDER BY created_at DESC, id DESC LIMIT $2`,
    [id, limit],
  );
}

export async function loadMaxGuests(id: number): Promise<number> {
  const rows = await query<{ max_guests: number }>(
    `SELECT COALESCE(max(max_guests), 2)::int AS max_guests FROM room_types WHERE listing_id = $1`,
    [id],
  );
  return Number(rows[0]?.max_guests ?? 2);
}

// 详情页与详情接口共用的取数入口：一次并发取齐，再由 payload 层按设备裁剪。
export async function loadListingSource(id: number): Promise<ListingSource | null> {
  const row = await loadListingRow(id);
  if (!row) return null;
  const [amenities, curve, reviews, maxGuests] = await Promise.all([
    loadAmenities(id),
    loadPriceCurve(id),
    loadReviews(id),
    loadMaxGuests(id),
  ]);
  return { row, amenities, curve, reviews, maxGuests };
}

export async function loadBooking(id: number): Promise<BookingRecord | null> {
  const rows = await query<BookingRecord & Record<string, unknown>>(
    `SELECT b.id, b.code, b.listing_id, l.name AS listing_name, c.name AS city,
            to_char(b.check_in, 'YYYY-MM-DD') AS check_in,
            to_char(b.check_out, 'YYYY-MM-DD') AS check_out,
            b.nights, b.guests, b.total_cents, b.status,
            to_char(b.created_at, 'YYYY-MM-DD') AS created_at
       FROM bookings b
       JOIN listings l ON l.id = b.listing_id
       JOIN cities c ON c.id = l.city_id
      WHERE b.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}
