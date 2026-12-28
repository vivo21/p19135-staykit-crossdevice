// 程序生成房源图片：主图（1800×1200 高熵噪声，约 2MB）+ 四张实拍（渐变与几何图形），
// 再按 320/640/1280 三档宽度生成 jpg / webp / avif 变体。固定种子，产物逐字节可复现。
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MEDIA = path.resolve(HERE, "..", "public", "media");
const FORCE = process.argv.includes("--force");
const SEED = 20261227;
const WIDTHS = [320, 640, 1280];
const NAMES = ["hero", "gallery-1", "gallery-2", "gallery-3", "gallery-4"];
const LISTINGS = 24;

function hsl(h, s, l) {
  const a = (s * Math.min(l, 1 - l));
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c);
  };
  const hex = (v) => v.toString(16).padStart(2, "0");
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

async function exists(file) {
  try {
    const st = await fs.stat(file);
    return st.size > 0;
  } catch {
    return false;
  }
}

function heroOriginal(id) {
  const w = 1800;
  const h = 1200;
  const buf = Buffer.alloc(w * h * 3);
  let s = (SEED + id * 7919) >>> 0;
  for (let i = 0; i < buf.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    buf[i] = (s >>> 24) & 255;
  }
  const hue = (id * 37) % 360;
  const sky = [hsl(hue, 0.55, 0.62), hsl((hue + 40) % 360, 0.6, 0.45)];
  const hexRgb = (x) => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)];
  const a = hexRgb(sky[0]);
  const b = hexRgb(sky[1]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 3;
      const t = (x / w + y / h) / 2;
      buf[o] = Math.min(255, Math.round(buf[o] * 0.65 + a[0] * (1 - t) + b[0] * t));
      buf[o + 1] = Math.min(255, Math.round(buf[o + 1] * 0.65 + a[1] * (1 - t) + b[1] * t));
      buf[o + 2] = Math.min(255, Math.round(buf[o + 2] * 0.65 + a[2] * (1 - t) + b[2] * t));
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 96 });
}

function gallerySvg(id, k) {
  const hue = (id * 29 + k * 47) % 360;
  const c0 = hsl(hue, 0.55, 0.72);
  const c1 = hsl((hue + 35) % 360, 0.62, 0.45);
  const c2 = hsl((hue + 70) % 360, 0.5, 0.25);
  const sunX = 820 + ((id * 53 + k * 31) % 300);
  const sunY = 140 + ((id * 17 + k * 29) % 120);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${c0}"/><stop offset="0.6" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
  </linearGradient></defs>
  <rect width="1200" height="800" fill="url(#g)"/>
  <circle cx="${sunX}" cy="${sunY}" r="${60 + ((id * k) % 50)}" fill="#fde68a" opacity="0.8"/>
  <path d="M0 640 L200 470 L380 610 L560 430 L780 660 L960 520 L1200 690 L1200 800 L0 800 Z" fill="${c2}" opacity="0.85"/>
  <text x="56" y="104" font-family="Arial, Microsoft YaHei" font-size="40" font-weight="700" fill="#ffffff">StayKit · 民宿实拍</text>
  <text x="56" y="152" font-family="Arial, Microsoft YaHei" font-size="24" fill="#f1f5f9">${id} 号房源 · 图 ${k} · 合成演示</text>
</svg>`;
}

async function main() {
  const t0 = Date.now();
  let written = 0;
  let skipped = 0;
  let heroBytes = 0;

  for (let id = 1; id <= LISTINGS; id++) {
    const origDir = path.join(MEDIA, "originals", String(id));
    const varDir = path.join(MEDIA, "variants", String(id));
    await fs.mkdir(origDir, { recursive: true });
    await fs.mkdir(varDir, { recursive: true });

    for (const name of NAMES) {
      const origFile = path.join(origDir, `${name}.jpg`);
      let origBuf;
      if (!FORCE && (await exists(origFile))) {
        origBuf = await fs.readFile(origFile);
        skipped += 1;
      } else {
        if (name === "hero") {
          origBuf = await heroOriginal(id).toBuffer();
          heroBytes = origBuf.length;
        } else {
          const k = Number(name.slice(-1));
          origBuf = await sharp(Buffer.from(gallerySvg(id, k))).jpeg({ quality: 86 }).toBuffer();
        }
        await fs.writeFile(origFile, origBuf);
        written += 1;
      }

      for (const w of WIDTHS) {
        const jpgFile = path.join(varDir, `${name}-${w}.jpg`);
        const webpFile = path.join(varDir, `${name}-${w}.webp`);
        const avifFile = path.join(varDir, `${name}-${w}.avif`);
        if (!FORCE && (await exists(jpgFile)) && (await exists(webpFile)) && (await exists(avifFile))) {
          skipped += 3;
          continue;
        }
        const resized = await sharp(origBuf).resize({ width: w }).jpeg({ quality: 78 }).toBuffer();
        await fs.writeFile(jpgFile, resized);
        await fs.writeFile(webpFile, await sharp(resized).webp({ quality: 72 }).toBuffer());
        await fs.writeFile(avifFile, await sharp(resized).avif({ quality: 45, effort: 1 }).toBuffer());
        written += 3;
      }
    }
  }

  const heroStat = await fs.stat(path.join(MEDIA, "originals", "1", "hero.jpg"));
  console.log(
    JSON.stringify({
      seed: SEED,
      listings: LISTINGS,
      images_per_listing: NAMES.length,
      widths: WIDTHS,
      files_written: written,
      files_skipped: skipped,
      hero_original_bytes: heroStat.size,
      ms: Date.now() - t0,
    }),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
