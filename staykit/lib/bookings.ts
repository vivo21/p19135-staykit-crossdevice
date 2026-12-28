import { query } from "./db";
import { nightsBetween } from "./format";
import { loadBooking, loadListingSource } from "./queries";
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

export interface FieldError {
  field: string;
  message: string;
}

export type CreateBookingResult =
  | { ok: true; booking: BookingRecord }
  | { ok: false; status: number; error: string; fields?: FieldError[] };

function isYmd(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  const fields: FieldError[] = [];
  if (!Number.isInteger(input.listing_id) || input.listing_id <= 0) {
    fields.push({ field: "listing_id", message: "房源编号不合法" });
  }
  if (!isYmd(input.check_in)) fields.push({ field: "check_in", message: "入住日期格式应为 YYYY-MM-DD" });
  if (!isYmd(input.check_out)) fields.push({ field: "check_out", message: "退房日期格式应为 YYYY-MM-DD" });
  if (!Number.isInteger(input.guests) || input.guests < 1) {
    fields.push({ field: "guests", message: "入住人数至少 1 位" });
  }
  if (fields.length) return { ok: false, status: 422, error: "validation_failed", fields };

  const src = await loadListingSource(input.listing_id);
  if (!src) return { ok: false, status: 404, error: "not_found" };

  const nights = nightsBetween(input.check_in, input.check_out);
  if (!(nights > 0)) {
    fields.push({ field: "check_out", message: "退房日期必须晚于入住日期" });
  }
  if (input.guests > src.maxGuests) {
    fields.push({ field: "guests", message: `该房源最多入住 ${src.maxGuests} 位` });
  }
  let total = 0;
  if (nights > 0) {
    const computed = totalForRange(src.curve, input.check_in, input.check_out, src.row.cleaning_fee_cents);
    if (computed === null) {
      fields.push({ field: "check_in", message: "所选日期区间含已订满的夜晚，请调整日期" });
    } else {
      total = computed;
    }
  }
  if (fields.length) return { ok: false, status: 422, error: "validation_failed", fields };

  const inserted = await query<Record<string, unknown>>(
    `WITH n AS (SELECT nextval('bookings_id_seq') AS id)
     INSERT INTO bookings (id, code, listing_id, check_in, check_out, nights, guests, total_cents, status)
     SELECT n.id, 'BK-' || lpad(n.id::text, 6, '0'), $1, $2, $3, $4, $5, $6, 'confirmed' FROM n
     RETURNING id`,
    [input.listing_id, input.check_in, input.check_out, nights, input.guests, total],
  );
  const booking = await loadBooking(Number(inserted[0].id));
  if (!booking) return { ok: false, status: 500, error: "internal" };
  return { ok: true, booking };
}
