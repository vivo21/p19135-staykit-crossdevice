import { query } from "./db";
import { nightsBetween } from "./format";
import { getListingRow, getPriceCurve } from "./listings";
import { totalForRange } from "./pricing";

export interface CreateBookingInput {
  listing_id: number;
  check_in: string;
  check_out: string;
  guests: number;
}

export interface BookingRecord {
  id: number;
  code: string;
  listing_id: number;
  listing_name: string;
  city: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  total_cents: number;
  status: string;
  created_at: string;
}

export type CreateBookingResult =
  | { ok: true; booking: BookingRecord }
  | { ok: false; status: number; error: string; fields?: { field: string; message: string }[] };

export async function getBooking(id: number): Promise<BookingRecord | null> {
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

export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  if (
    !Number.isInteger(input.listing_id) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.check_in) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.check_out) ||
    !Number.isInteger(input.guests) ||
    input.guests < 1
  ) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  const row = await getListingRow(input.listing_id);
  if (!row) return { ok: false, status: 404, error: "not_found" };

  // 现有实现：只算价入库，不校验日期先后与库存
  const nights = nightsBetween(input.check_in, input.check_out);
  const curve = await getPriceCurve(input.listing_id);
  const total =
    Number.isFinite(nights) && nights > 0
      ? totalForRange(curve, input.check_in, input.check_out, row.cleaning_fee_cents) ?? 0
      : 0;

  const inserted = await query<Record<string, unknown>>(
    `WITH n AS (SELECT nextval('bookings_id_seq') AS id)
     INSERT INTO bookings (id, code, listing_id, check_in, check_out, nights, guests, total_cents, status)
     SELECT n.id, 'BK-' || lpad(n.id::text, 6, '0'), $1, $2, $3, $4, $5, $6, 'confirmed' FROM n
     RETURNING id`,
    [input.listing_id, input.check_in, input.check_out, nights, input.guests, total],
  );
  const id = Number(inserted[0].id);
  const booking = await getBooking(id);
  if (!booking) return { ok: false, status: 500, error: "internal" };
  return { ok: true, booking };
}
