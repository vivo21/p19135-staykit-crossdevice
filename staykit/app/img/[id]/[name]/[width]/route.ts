import { NextResponse } from "next/server";
import { IMAGE_NAMES, readOriginal, readVariant } from "@/lib/media";

export const dynamic = "force-dynamic";

// 图片变体：三档宽度（320/640/1280）× 三种格式（avif/webp/jpg），由 scripts/build-images.mjs 预生成。
// 不在三档内的宽度或缺失的变体一律回退原图，保证任何情况下都有图可出。
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string; name: string; width: string }> },
) {
  const { id, name, width } = await ctx.params;
  const listingId = Number(id);
  const w = Number(width);
  if (
    !Number.isInteger(listingId) ||
    listingId < 1 ||
    !(IMAGE_NAMES as readonly string[]).includes(name)
  ) {
    return new NextResponse("not found", { status: 404 });
  }

  const accept = req.headers.get("accept") || "";
  const variant = await readVariant(listingId, name, w, accept);
  if (variant) {
    return new NextResponse(new Uint8Array(variant.buf), {
      status: 200,
      headers: {
        "content-type": variant.type,
        "content-length": String(variant.buf.length),
        "cache-control": "public, max-age=3600",
        vary: "Accept",
      },
    });
  }

  const original = await readOriginal(listingId, name);
  if (original) {
    return new NextResponse(new Uint8Array(original), {
      status: 200,
      headers: {
        "content-type": "image/jpeg",
        "content-length": String(original.length),
        "cache-control": "public, max-age=3600",
        vary: "Accept",
      },
    });
  }
  return new NextResponse("not found", { status: 404 });
}
