import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { readHints } from "@/lib/device";
import { buildListingPayload } from "@/lib/listings";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const listingId = Number(id);
  if (!Number.isInteger(listingId) || listingId <= 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const hints = readHints(req.headers);
  const payload = await buildListingPayload(listingId, hints);
  if (!payload) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = JSON.stringify(payload);
  const etag = `"${createHash("sha1").update(body).digest("hex")}"`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, max-age=30",
      vary: "Sec-CH-UA-Mobile, Save-Data, Accept",
      etag,
    },
  });
}
