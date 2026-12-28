import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { wantsAvif, wantsWebp } from "@/lib/device";

export const dynamic = "force-dynamic";

// 图片变体：三档宽度（320/640/1280）× 三种格式（avif/webp/jpg），由 scripts/build-images.mjs 预生成。
// 不在三档内的宽度或缺失的变体一律回退原图，保证任何情况下都有图可出。
const ALLOWED_WIDTHS = new Set([320, 640, 1280]);
const IMAGE_NAMES = new Set(["hero", "gallery-1", "gallery-2", "gallery-3", "gallery-4"]);

function mediaRoot(): string {
  return path.join(process.cwd(), "public", "media");
}

function pickFormat(accept: string): { ext: string; type: string } {
  if (wantsAvif(accept)) return { ext: "avif", type: "image/avif" };
  if (wantsWebp(accept)) return { ext: "webp", type: "image/webp" };
  return { ext: "jpg", type: "image/jpeg" };
}

async function fileResponse(file: string, type: string): Promise<NextResponse | null> {
  try {
    const buf = await fs.readFile(file);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": type,
        "content-length": String(buf.length),
        "cache-control": "public, max-age=3600",
        vary: "Accept",
      },
    });
  } catch {
    return null;
  }
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string; name: string; width: string }> },
) {
  const { id, name, width } = await ctx.params;
  const listingId = Number(id);
  const w = Number(width);
  if (!Number.isInteger(listingId) || listingId < 1 || !IMAGE_NAMES.has(name)) {
    return new NextResponse("not found", { status: 404 });
  }
  const root = mediaRoot();
  if (ALLOWED_WIDTHS.has(w)) {
    const fmt = pickFormat(req.headers.get("accept") || "");
    const variant = path.join(root, "variants", String(listingId), `${name}-${w}.${fmt.ext}`);
    const hit = await fileResponse(variant, fmt.type);
    if (hit) return hit;
  }
  const original = path.join(root, "originals", String(listingId), `${name}.jpg`);
  const fallback = await fileResponse(original, "image/jpeg");
  if (fallback) return fallback;
  return new NextResponse("not found", { status: 404 });
}
