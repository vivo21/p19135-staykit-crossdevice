// h1–h6 设备裁剪（TASK §4）：按 Sec-CH-UA-Mobile 提示裁剪载荷，缺头保守走全量，
// 响应带 Vary/ETag 缓存维度，桌面/移动字节比达标，字段集严格区分。
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import * as H from "./harness";

const URL = `/api/listings/${H.LISTING_ID}`;
const MOBILE = { "sec-ch-ua-mobile": "?1" };
const DESKTOP = { "sec-ch-ua-mobile": "?0" };

const COMPACT_KEYS = [
  "id",
  "name",
  "city",
  "summary",
  "cover",
  "rating",
  "price_from_cents",
  "available",
  "amenities_summary",
  "cleaning_fee_cents",
  "max_guests",
];
const FULL_ONLY_KEYS = ["long_description", "amenities", "price_curve", "house_rules", "host", "reviews"];

beforeAll(async () => {
  await H.resetDb();
}, 240000);

afterAll(async () => {
  await H.closePool();
});

describe("设备裁剪", () => {
  test("h1 移动提示头下不下发长描述与设施全文", async () => {
    const r = await H.http("GET", URL, { headers: MOBILE });
    expect(r.status).toBe(200);
    const b = r.body;
    expect(
      Object.keys(b).length,
      `移动载荷应恰为 11 键，实际 ${Object.keys(b).length} 键：${Object.keys(b).join(",")}`,
    ).toBe(COMPACT_KEYS.length);
    expect(b.long_description, "移动载荷仍含 long_description").toBeUndefined();
    const full = await H.amenityCount(H.LISTING_ID);
    expect(full, "oracle：房源 1 的设施数应 ≥ 10").toBeGreaterThanOrEqual(10);
    const n = Array.isArray(b.amenities) ? b.amenities.length : 0;
    expect(n, `移动载荷仍下发设施全文（${n} 项，库里共 ${full} 项）`).toBeLessThanOrEqual(5);
    expect(b.amenities_summary, "移动载荷缺设施摘要").toBeTruthy();
  });

  test("h2 桌面提示头下发全量", async () => {
    const r = await H.http("GET", URL, { headers: DESKTOP });
    expect(r.status).toBe(200);
    const b = r.body;
    const row = await H.listingRow(H.LISTING_ID);
    expect(typeof b.long_description, "桌面载荷缺长描述").toBe("string");
    expect(b.long_description.length, "长描述长度与库里不一致").toBe(row.long_description.length);
    expect(b.amenities.length, "桌面设施数与库里不一致").toBe(await H.amenityCount(H.LISTING_ID));
    expect(b.price_curve.length, "价格曲线应含 30 晚").toBe(30);
    expect(b.house_rules.length, "缺少入住须知").toBeGreaterThanOrEqual(5);
    expect(b.host?.name, "房东信息与库里不一致").toBe(row.host_name);
    expect(b.reviews.length, "桌面载荷应含 3 条点评预览").toBe(3);
  });

  test("h3 缺设备提示头按保守默认走全量", async () => {
    const r = await H.http("GET", URL); // 不带 Sec-CH-UA-Mobile，UA 也不是移动端
    expect(r.status).toBe(200);
    const b = r.body;
    expect(b.long_description, "缺头时应保守下发全量（含长描述）").toBeTruthy();
    expect(b.amenities.length, "缺头时应下发设施全文").toBe(await H.amenityCount(H.LISTING_ID));
    expect(b.price_curve.length).toBe(30);
    for (const k of FULL_ONLY_KEYS) expect(b, `缺头时缺字段 ${k}`).toHaveProperty(k);
  });

  test("h4 缓存键含设备提示维度", async () => {
    const m1 = await H.http("GET", URL, { headers: MOBILE });
    const m2 = await H.http("GET", URL, { headers: MOBILE });
    const d1 = await H.http("GET", URL, { headers: DESKTOP });
    const vary = (m1.headers.get("vary") || "").toLowerCase();
    expect(vary, `Vary 未包含 Sec-CH-UA-Mobile：${vary}`).toContain("sec-ch-ua-mobile");
    expect(vary, `Vary 未包含 Save-Data：${vary}`).toContain("save-data");
    expect(vary, `Vary 未包含 Accept：${vary}`).toContain("accept");
    const cc = (m1.headers.get("cache-control") || "").toLowerCase();
    expect(cc, `Cache-Control 应含 private：${cc}`).toContain("private");
    expect(cc, `Cache-Control 应含 max-age=30：${cc}`).toMatch(/max-age=30\b/);
    const em = m1.headers.get("etag");
    const ed = d1.headers.get("etag");
    expect(em, "移动响应缺 ETag").toBeTruthy();
    expect(ed, "桌面响应缺 ETag").toBeTruthy();
    expect(em, "移动与桌面 ETag 相同，缓存键未区分设备提示").not.toBe(ed);
    expect(m2.headers.get("etag"), "同一提示的 ETag 不稳定").toBe(em);
  });

  test("h5 同 URL 两头响应字节比达标", async () => {
    const m = await H.http("GET", URL, { headers: MOBILE });
    const d = await H.http("GET", URL, { headers: DESKTOP });
    const ratio = d.bytes / m.bytes;
    expect(
      ratio,
      `桌面/移动字节比 ${ratio.toFixed(2)} 未达 2.0（桌面 ${d.bytes}B，移动 ${m.bytes}B）`,
    ).toBeGreaterThanOrEqual(2.0);
  });

  test("h6 载荷字段集按设备严格区分", async () => {
    const row = await H.listingRow(H.LISTING_ID);
    const m = await H.http("GET", URL, { headers: MOBILE });
    const d = await H.http("GET", URL, { headers: DESKTOP });

    expect(
      Object.keys(d.body).length,
      `桌面载荷应恰为 17 键，实际 ${Object.keys(d.body).length} 键：${Object.keys(d.body).join(",")}`,
    ).toBe(COMPACT_KEYS.length + FULL_ONLY_KEYS.length);
    for (const k of COMPACT_KEYS) expect(m.body, `移动载荷缺字段 ${k}`).toHaveProperty(k);
    for (const k of ["long_description", "house_rules", "host", "reviews"]) {
      expect(m.body, `移动载荷不应含 ${k}`).not.toHaveProperty(k);
    }
    for (const k of [...COMPACT_KEYS, ...FULL_ONLY_KEYS]) {
      expect(d.body, `桌面载荷缺字段 ${k}`).toHaveProperty(k);
    }

    expect(m.body.id).toBe(H.LISTING_ID);
    expect(m.body.name).toBe(row.name);
    expect(m.body.city).toBe(row.city);
    expect(m.body.rating).toBeCloseTo(row.rating, 1);
    expect(m.body.cleaning_fee_cents).toBe(row.cleaning_fee_cents);
    const range = await H.availableRange(H.LISTING_ID);
    expect(m.body.available).toMatchObject({ from: range.from, to: range.to, nights: range.nights });
    expect(m.body.max_guests).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(m.body.amenities_summary)).toBe(true);
    expect(m.body.amenities_summary.length).toBeGreaterThan(0);
    expect(m.body.amenities_summary.length).toBeLessThanOrEqual(5);
    expect(m.body.cover).toMatch(new RegExp(`^/img/${H.LISTING_ID}/hero/\\d+$`));
  });
});
