import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { wantsAvif, wantsWebp } from "./device";

// 图片变体契约（TASK §3.5）：三档宽度 × 三种格式。与 solution 的预生成读盘不同，
// alt 实现按需从原图现算并放进进程内缓存，第一次请求付编码成本，之后命中缓存。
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

const cache = new Map<string, { buf: Buffer; type: string }>();

export async function readOriginal(listingId: number, name: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(mediaRoot(), "originals", String(listingId), `${name}.jpg`));
  } catch {
    return null;
  }
}

export async function readVariant(
  listingId: number,
  name: string,
  width: number,
  accept: string,
): Promise<{ buf: Buffer; type: string } | null> {
  if (!(ALLOWED_WIDTHS as readonly number[]).includes(width)) return null;
  const fmt = pickFormat(accept);
  const key = `${listingId}/${name}/${width}/${fmt.ext}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const original = await readOriginal(listingId, name);
  if (!original) return null;

  let pipe = sharp(original).resize({ width, withoutEnlargement: true });
  if (fmt.ext === "avif") pipe = pipe.avif({ quality: 45, effort: 1 });
  else if (fmt.ext === "webp") pipe = pipe.webp({ quality: 72 });
  else pipe = pipe.jpeg({ quality: 78 });

  const buf = await pipe.toBuffer();
  const entry = { buf, type: fmt.type };
  cache.set(key, entry);
  return entry;
}

export function srcSet(listingId: number, name: string, widths: readonly number[]): string {
  return widths.map((w) => `/img/${listingId}/${name}/${w} ${w}w`).join(", ");
}
