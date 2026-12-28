import { query } from "./db";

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
