import { query } from "./db";
import type { DeviceHints } from "./device";
import type { NightPrice } from "./pricing";

export interface ListingRow {
  id: number;
  name: string;
  city: string;
  summary: string;
  long_description: string;
  rating: number;
  review_count: number;
  cleaning_fee_cents: number;
  host_name: string;
  host_since: number;
  host_response_rate: number;
  house_rules: string[];
}

export interface Amenity {
  code: string;
  name: string;
}

export interface Review {
  id: number;
  author: string;
  rating: number;
  body: string;
  created_at: string;
}

export async function getListingRow(id: number): Promise<ListingRow | null> {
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

export async function getAmenities(id: number): Promise<Amenity[]> {
  return query<Amenity & Record<string, unknown>>(
    `SELECT a.code, a.name
       FROM listing_amenities la JOIN amenities a ON a.code = la.code
      WHERE la.listing_id = $1
      ORDER BY a.code ASC`,
    [id],
  );
}

export async function getPriceCurve(id: number): Promise<NightPrice[]> {
  return query<NightPrice & Record<string, unknown>>(
    `SELECT to_char(stay_date, 'YYYY-MM-DD') AS date, price_cents, available
       FROM prices WHERE listing_id = $1 ORDER BY stay_date ASC`,
    [id],
  );
}

export async function getReviews(id: number, limit = 200): Promise<Review[]> {
  return query<Review & Record<string, unknown>>(
    `SELECT id, author, rating, body, to_char(created_at, 'YYYY-MM-DD') AS created_at
       FROM reviews WHERE listing_id = $1
      ORDER BY created_at DESC, id DESC LIMIT $2`,
    [id, limit],
  );
}

export interface CompactPayload {
  id: number;
  name: string;
  city: string;
  summary: string;
  cover: string;
  rating: number;
  price_from_cents: number;
  available: { from: string | null; to: string | null; nights: number };
  amenities_summary: string[];
  cleaning_fee_cents: number;
  max_guests: number;
}

export async function buildListingPayload(id: number, hints: DeviceHints) {
  const row = await getListingRow(id);
  if (!row) return null;
  const [amenities, curve, reviews, guestRows] = await Promise.all([
    getAmenities(id),
    getPriceCurve(id),
    getReviews(id, 3),
    query<{ max_guests: number }>(`SELECT COALESCE(max(max_guests), 2)::int AS max_guests FROM room_types WHERE listing_id = $1`, [id]),
  ]);
  const open = curve.filter((n) => n.available);
  const compact: CompactPayload = {
    id: row.id,
    name: row.name,
    city: row.city,
    summary: row.summary,
    cover: `/img/${row.id}/hero/640`,
    rating: row.rating,
    price_from_cents: open.length ? Math.min(...open.map((n) => n.price_cents)) : 0,
    available: {
      from: open[0]?.date ?? null,
      to: open[open.length - 1]?.date ?? null,
      nights: open.length,
    },
    amenities_summary: amenities.slice(0, 5).map((a) => a.name),
    cleaning_fee_cents: row.cleaning_fee_cents,
    max_guests: Number(guestRows[0]?.max_guests ?? 2),
  };
  if (!hints.mobile) {
    return {
      ...compact,
      long_description: row.long_description,
      amenities,
      price_curve: curve,
      house_rules: row.house_rules,
      host: {
        name: row.host_name,
        since: row.host_since,
        response_rate: row.host_response_rate,
      },
      reviews,
    };
  }
  // 现有实现：移动端只裁掉长描述，设施全文与价格曲线仍照发
  return { ...compact, amenities, price_curve: curve };
}

export interface ListingCard {
  id: number;
  name: string;
  city: string;
  rating: number;
  price_from_cents: number;
}

export async function listListingCards(): Promise<ListingCard[]> {
  const rows = await query<Record<string, unknown>>(
    `SELECT l.id, l.name, c.name AS city, l.rating::float8 AS rating,
            (SELECT min(p.price_cents) FROM prices p WHERE p.listing_id = l.id AND p.available) AS price_from_cents
       FROM listings l JOIN cities c ON c.id = l.city_id
      WHERE l.status = 'published' ORDER BY l.id ASC`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    city: String(r.city),
    rating: Number(r.rating),
    price_from_cents: Number(r.price_from_cents ?? 0),
  }));
}
