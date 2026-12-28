import { NextResponse } from "next/server";
import { listListingCards } from "@/lib/listings";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await listListingCards();
  return NextResponse.json({ items });
}
