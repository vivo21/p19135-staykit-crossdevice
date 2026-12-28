import { NextResponse } from "next/server";
import { createBooking, type CreateBookingInput } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: Partial<CreateBookingInput>;
  try {
    body = (await req.json()) as Partial<CreateBookingInput>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const result = await createBooking({
    listing_id: Number(body.listing_id),
    check_in: String(body.check_in ?? ""),
    check_out: String(body.check_out ?? ""),
    guests: Number(body.guests),
  });
  if (!result.ok) {
    return NextResponse.json(
      result.fields ? { error: result.error, fields: result.fields } : { error: result.error },
      { status: result.status },
    );
  }
  const b = result.booking;
  return NextResponse.json(
    {
      id: b.id,
      code: b.code,
      listing_id: b.listing_id,
      check_in: b.check_in,
      check_out: b.check_out,
      nights: b.nights,
      guests: b.guests,
      total_cents: b.total_cents,
      status: b.status,
    },
    { status: 201 },
  );
}
