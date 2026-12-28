import fs from "node:fs/promises";
import path from "node:path";
import { wantsAvif, wantsWebp } from "./device";

// 图片变体契约（TASK §3.4）：三档宽度 × 三种格式，由 scripts/build-images.mjs 预生成到
// public/media/variants/<id>/<name>-<width>.<ext>；原图在 public/media/originals/<id>/<name>.jpg。
export const ALLOWED_WIDTHS = [320, 640, 1280] as const;
export const IMAGE_NAMES = ["hero", "gallery-1", "gallery-2", "gallery-3", "gallery-4"] as const;

export function mediaRoot(): string {
  return path.join(process.cwd(), "public", "media");
}

export function pickFormat(accept: string): { ext: string; type: string } {
  if (wantsAvif(accept)) return { ext: "avif", type: "image/avif" };
  if (wantsWebp(accept)) return { ext: "webp", type: "image/webp" };
  return { ext: "jpg", type: "image/jpeg" };
}

export async function readVariant(
  listingId: number,
  name: string,
  width: number,
  accept: string,
): Promise<{ buf: Buffer; type: string } | null> {
  if (!(ALLOWED_WIDTHS as readonly number[]).includes(width)) return null;
  const fmt = pickFormat(accept);
  try {
    const buf = await fs.readFile(
      path.join(mediaRoot(), "variants", String(listingId), `${name}-${width}.${fmt.ext}`),
    );
    return { buf, type: fmt.type };
  } catch {
    return null;
  }
}

export async function readOriginal(listingId: number, name: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(mediaRoot(), "originals", String(listingId), `${name}.jpg`));
  } catch {
    return null;
  }
}

export function srcSet(listingId: number, name: string, widths: readonly number[]): string {
  return widths.map((w) => `/img/${listingId}/${name}/${w} ${w}w`).join(", ");
}
