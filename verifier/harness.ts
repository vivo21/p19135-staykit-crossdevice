// 判分夹具：HTTP 客户端 + 数据库断言通道 + 独立 oracle + 浏览器启动。
// 期望值一律由 TASK.md §3 契约与「从库里全量读出的房价/设施/点评」在 JS 侧独立推出，
// 不复用被测实现的函数，也不信任接口自己返回的数字。
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import type { Browser, Page } from "playwright-core";

const { Pool } = pg;
const PG = { host: "127.0.0.1", port: 5433, user: "postgres", password: "clawhunt123" };

export const DB_NAME = "staykit";
export const DB_URL =
  process.env.STAYKIT_DB_URL || `postgres://postgres:clawhunt123@127.0.0.1:5433/${DB_NAME}`;
export const PORT = Number(process.env.STAYKIT_PORT ?? 8206);
export const BASE = `http://127.0.0.1:${PORT}`;
export const ROOT = process.cwd();

// 三档判分视口（TASK §3.1）：手机 / 平板 / 桌面。
export const VIEWPORTS = {
  phone: { width: 360, height: 800 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
} as const;

export const LISTING_ID = 1;
export const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
export const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const pool = new Pool({ ...PG, database: DB_NAME, max: 8, application_name: "staykit-verifier" });

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool.query(sql, params as never[]);
  return r.rows as T[];
}

export async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(sql, params))[0];
}

export async function closePool(): Promise<void> {
  await pool.end();
}

// —— HTTP 客户端 ——
export interface HttpResult {
  status: number;
  body: any;
  text: string;
  buf: Buffer;
  headers: Headers;
  bytes: number;
}

export async function http(
  method: string,
  p: string,
  opts: { headers?: Record<string, string>; body?: unknown; redirect?: RequestRedirect } = {},
): Promise<HttpResult> {
  // 逐请求关闭连接：Node fetch 默认 keep-alive，Next 的 HTTP 服务约 5s 会半关闭空闲连接，
  // 用例之间若有空闲间隙，复用旧连接发 POST 会偶发 ECONNRESET 假红。
  const headers: Record<string, string> = { connection: "close", ...(opts.headers || {}) };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers,
    redirect: opts.redirect ?? "manual",
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  const text = buf.toString("utf8");
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body, text, buf, headers: res.headers, bytes: buf.length };
}

// —— 脚本执行（migrate / seed / build-images）——
export function runScript(rel: string, args: string[] = []): string {
  const r = spawnSync(process.execPath, [path.join(ROOT, rel), ...args], {
    cwd: ROOT,
    env: { ...process.env, STAYKIT_DB_URL: DB_URL },
    encoding: "utf8",
    timeout: 240000,
  });
  if (r.status !== 0) {
    throw new Error(`${rel} 退出码 ${r.status}：${(r.stderr || r.stdout || "").trim().slice(-800)}`);
  }
  return (r.stdout ?? "").trim();
}

// 重灌判分库：重建 public schema → migrate → seed。图片变体是磁盘产物，不随库重置。
export async function resetDb(): Promise<void> {
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  runScript("staykit/scripts/migrate.js");
  runScript("staykit/scripts/seed.mjs");
}

// —— 独立 oracle ——
export interface ListingRow {
  id: number;
  name: string;
  city: string;
  long_description: string;
  summary: string;
  rating: number;
  cleaning_fee_cents: number;
  host_name: string;
  house_rules: string[];
}

export async function listingRow(id: number): Promise<ListingRow> {
  const r = await one<Record<string, unknown>>(
    `SELECT l.id, l.name, c.name AS city, l.long_description, l.summary, l.rating::float8 AS rating,
            l.cleaning_fee_cents, l.host_name, l.house_rules
       FROM listings l JOIN cities c ON c.id = l.city_id WHERE l.id = $1`,
    [id],
  );
  if (!r) throw new Error(`oracle: 房源 ${id} 不存在`);
  return {
    id: Number(r.id),
    name: String(r.name),
    city: String(r.city),
    long_description: String(r.long_description),
    summary: String(r.summary),
    rating: Number(r.rating),
    cleaning_fee_cents: Number(r.cleaning_fee_cents),
    host_name: String(r.host_name),
    house_rules: (r.house_rules as string[]) ?? [],
  };
}

export async function amenityCount(id: number): Promise<number> {
  const r = await one<{ n: number }>(
    "SELECT count(*)::int AS n FROM listing_amenities WHERE listing_id = $1",
    [id],
  );
  return Number(r?.n ?? 0);
}

export async function reviewCount(id: number): Promise<number> {
  const r = await one<{ n: number }>("SELECT count(*)::int AS n FROM reviews WHERE listing_id = $1", [id]);
  return Number(r?.n ?? 0);
}

export interface NightRow {
  date: string;
  price_cents: number;
  available: boolean;
}

export async function priceCurve(id: number): Promise<NightRow[]> {
  const rows = await q<Record<string, unknown>>(
    `SELECT to_char(stay_date, 'YYYY-MM-DD') AS date, price_cents, available
       FROM prices WHERE listing_id = $1 ORDER BY stay_date ASC`,
    [id],
  );
  return rows.map((r) => ({
    date: String(r.date),
    price_cents: Number(r.price_cents),
    available: Boolean(r.available),
  }));
}

export async function availableRange(id: number): Promise<{ from: string; to: string; nights: number }> {
  const open = (await priceCurve(id)).filter((n) => n.available);
  return { from: open[0].date, to: open[open.length - 1].date, nights: open.length };
}

// 订单总价 oracle：区间内每晚房价之和 + 清洁费（区间不合法或含订满夜返回 null）。
export async function expectedTotal(id: number, checkIn: string, checkOut: string): Promise<number | null> {
  const row = await listingRow(id);
  const curve = await priceCurve(id);
  const picked = curve.filter((n) => n.date >= checkIn && n.date < checkOut);
  if (!picked.length || picked.some((n) => !n.available)) return null;
  return picked.reduce((s, n) => s + n.price_cents, 0) + row.cleaning_fee_cents;
}

// 金额格式的独立抄录：¥ + 千分位，整元不带小数。
export function formatCny(cents: number): string {
  const yuan = Math.floor(cents / 100);
  const frac = cents % 100;
  const withSep = yuan.toLocaleString("en-US");
  return frac === 0 ? `¥${withSep}` : `¥${withSep}.${String(frac).padStart(2, "0")}`;
}

export interface BookingRow {
  id: number;
  code: string;
  listing_id: number;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  total_cents: number;
  status: string;
}

export async function bookingRow(id: number): Promise<BookingRow | null> {
  const r = await one<Record<string, unknown>>(
    `SELECT id, code, listing_id, to_char(check_in, 'YYYY-MM-DD') AS check_in,
            to_char(check_out, 'YYYY-MM-DD') AS check_out, nights, guests, total_cents, status
       FROM bookings WHERE id = $1`,
    [id],
  );
  if (!r) return null;
  return {
    id: Number(r.id),
    code: String(r.code),
    listing_id: Number(r.listing_id),
    check_in: String(r.check_in),
    check_out: String(r.check_out),
    nights: Number(r.nights),
    guests: Number(r.guests),
    total_cents: Number(r.total_cents),
    status: String(r.status),
  };
}

// —— 图片文件（TASK §3.5 契约路径）——
export function mediaRoot(): string {
  return path.join(ROOT, "staykit", "public", "media");
}

export function originalFile(id: number, name: string): string {
  return path.join(mediaRoot(), "originals", String(id), `${name}.jpg`);
}

export function variantFile(id: number, name: string, width: number, ext: string): string {
  return path.join(mediaRoot(), "variants", String(id), `${name}-${width}.${ext}`);
}

export async function imageMeta(buf: Buffer): Promise<{ format?: string; width?: number; height?: number }> {
  const sharpMod = await import("sharp");
  const sharp = sharpMod.default;
  const m = await sharp(buf).metadata();
  return { format: m.format, width: m.width, height: m.height };
}

// —— 浏览器（Playwright Chromium 无头）——
// 内核从 ms-playwright 缓存解析（playwright-core 1.49.1 ↔ chromium-1148）；
// 全新环境先执行 npx -y playwright@1.49.1 install chromium。
export async function launchBrowser(): Promise<Browser> {
  let chromium: typeof import("playwright-core").chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch (e) {
    throw new Error(`缺少 playwright-core：先 npm ci（${(e as Error).message}）`);
  }
  try {
    return await chromium.launch({ headless: true });
  } catch (e) {
    throw new Error(
      `Chromium 内核不可用：先执行 npx -y playwright@1.49.1 install chromium（${(e as Error).message}）`,
    );
  }
}

export interface PageOpts {
  timezoneId?: string;
  extraHTTPHeaders?: Record<string, string>;
}

export async function newPage(
  browser: Browser,
  vp: { width: number; height: number },
  opts: PageOpts = {},
): Promise<Page> {
  const mobile = vp.width <= 640;
  const ctx = await browser.newContext({
    viewport: vp,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
    userAgent: mobile ? MOBILE_UA : DESKTOP_UA,
    locale: "zh-CN",
    timezoneId: opts.timezoneId,
    extraHTTPHeaders: opts.extraHTTPHeaders,
  });
  return ctx.newPage();
}

export async function openDetail(
  browser: Browser,
  vp: { width: number; height: number },
  url: string = `/listings/${LISTING_ID}`,
  opts: PageOpts = {},
): Promise<Page> {
  const page = await newPage(browser, vp, opts);
  const res = await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded" });
  if (res?.status() !== 200) {
    const status = res?.status();
    await page.context().close();
    throw new Error(`详情页 ${url} 返回 ${status}，应为 200`);
  }
  await page.waitForSelector('[data-testid="reserve-btn"]', { timeout: 20000 });
  return page;
}

// —— 判分服务进程（global-setup 用）——
export function startServer(logFile: string): ChildProcess {
  const sink = fs.createWriteStream(logFile, { flags: "w" });
  const child = spawn("npm", ["start", "--", "--port", String(PORT)], {
    cwd: ROOT,
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  child.stdout?.pipe(sink);
  child.stderr?.pipe(sink);
  return child;
}

export function stopServer(child: ChildProcess | null): void {
  if (!child || child.killed) return;
  if (process.platform === "win32" && child.pid) {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

export async function waitForHealth(ms = 40000): Promise<void> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BASE}/api/health`, { headers: { connection: "close" } });
      if (r.ok) return;
    } catch {
      /* 还没起来 */
    }
    await new Promise((s) => setTimeout(s, 300));
  }
  throw new Error(`服务在 ${ms}ms 内没有就绪：${BASE}/api/health`);
}
