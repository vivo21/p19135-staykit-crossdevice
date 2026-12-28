// 证据采集：在 8206 服务已启动的前提下，抓取契约快照、图片变体哈希与三宽布局截图。
// 用法：node evidence/tools/collect.mjs <tag>   （tag = solution | alt）
import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import { chromium } from "playwright-core";

const tag = process.argv[2];
if (!tag) throw new Error("missing tag");
const base = "http://127.0.0.1:8206";
const root = process.cwd();
const evDir = process.env.EV_DIR ? path.resolve(process.env.EV_DIR) : path.join(root, "evidence");
await fs.mkdir(path.join(evDir, "screenshots"), { recursive: true });
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function getJson(url, headers) {
  const res = await fetch(url, { headers: { ...headers, connection: "close" } });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, bytes: buf.length, json: JSON.parse(buf.toString("utf8")), headers: Object.fromEntries(res.headers) };
}

// 1) 契约快照：同 URL 在移动/桌面提示头下的载荷与体积
const mobile = await getJson(`${base}/api/listings/1`, {
  "sec-ch-ua-mobile": "?1",
  "user-agent": MOBILE_UA,
  accept: "application/json",
});
const desktop = await getJson(`${base}/api/listings/1`, {
  "sec-ch-ua-mobile": "?0",
  "user-agent": DESKTOP_UA,
  accept: "application/json",
});
await fs.writeFile(
  path.join(evDir, `contract_${tag}.json`),
  JSON.stringify(
    {
      tag,
      url: "/api/listings/1",
      mobile: { status: mobile.status, bytes: mobile.bytes, vary: mobile.headers.vary, etag: mobile.headers.etag, body: mobile.json },
      desktop: { status: desktop.status, bytes: desktop.bytes, vary: desktop.headers.vary, etag: desktop.headers.etag, body: desktop.json },
    },
    null,
    2,
  ) + "\n",
);

// 2) 图片变体哈希：三宽 × 三格式
const variants = {};
for (const name of ["hero", "gallery-1"]) {
  for (const w of [320, 640, 1280]) {
    for (const [fmt, accept] of [
      ["avif", "image/avif,image/webp,*/*;q=0.8"],
      ["webp", "image/webp,image/jpeg;q=0.9"],
      ["jpg", "image/jpeg"],
    ]) {
      const res = await fetch(`${base}/img/1/${name}/${w}`, { headers: { accept, connection: "close" } });
      const buf = Buffer.from(await res.arrayBuffer());
      variants[`${name}-${w}.${fmt}`] = {
        status: res.status,
        type: res.headers.get("content-type"),
        bytes: buf.length,
        sha256: sha256(buf),
      };
    }
  }
}
const disk = {};
if (tag === "solution") {
  for (const key of Object.keys(variants)) {
    const p = path.join(root, "staykit", "public", "media", "variants", "1", key);
    disk[key] = sha256(await fs.readFile(p));
  }
}
await fs.writeFile(
  path.join(evDir, `variants_${tag}.json`),
  JSON.stringify({ tag, variants, preGeneratedFileSha256: disk }, null, 2) + "\n",
);

// 3) 三宽布局截图（整页，先滚到顶）
const browser = await chromium.launch({ headless: true });
const shots = [
  ["phone", { width: 360, height: 800 }, true],
  ["tablet", { width: 768, height: 1024 }, false],
  ["desktop", { width: 1440, height: 900 }, false],
];
const layout = {};
for (const [vpName, viewport, mobileFlag] of shots) {
  const ctx = await browser.newContext({
    viewport,
    isMobile: mobileFlag,
    hasTouch: mobileFlag,
    deviceScaleFactor: 1,
    userAgent: mobileFlag ? MOBILE_UA : DESKTOP_UA,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
    extraHTTPHeaders: { "sec-ch-ua-mobile": mobileFlag ? "?1" : "?0" },
  });
  const page = await ctx.newPage();
  await page.goto(`${base}/listings/1`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="reserve-btn"]');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(evDir, "screenshots", `${tag}-${vpName}.png`), fullPage: true });
  layout[vpName] = await page.evaluate(() => {
    const bar = document.querySelector('[data-testid="booking-bar"]')?.getBoundingClientRect();
    const grid = document.querySelector('[data-testid="reviews-grid"]');
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      rootOffsetWidth: (document.querySelector(".page") || document.body.firstElementChild).offsetWidth,
      bookingBar: bar ? { left: Math.round(bar.left), top: Math.round(bar.top), width: Math.round(bar.width), height: Math.round(bar.height), position: getComputedStyle(document.querySelector('[data-testid="booking-bar"]')).position } : null,
      reviewColumns: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length : null,
    };
  });
  await ctx.close();
}
await browser.close();
await fs.writeFile(path.join(evDir, `layout_${tag}.json`), JSON.stringify({ tag, layout }, null, 2) + "\n");
console.log(JSON.stringify({ tag, mobileBytes: mobile.bytes, desktopBytes: desktop.bytes, layout }, null, 2));
