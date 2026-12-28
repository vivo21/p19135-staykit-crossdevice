// s1–s4 服务端渲染与水合（TASK §4）：首屏 HTML 直出标题/价格/可订日期、深链刷新 200、
// 水合无失配警告、两端时区与币种格式一致。
// r1–r2 回归（TASK §4）：桌面旧下单流程可用且确认页服务端直出；错误态与 404。
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Browser } from "playwright-core";
import * as H from "./harness";

let browser: Browser;

beforeAll(async () => {
  browser = await H.launchBrowser();
  await H.resetDb();
}, 240000);

afterAll(async () => {
  await browser?.close();
  await H.closePool();
});

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("服务端渲染与水合", () => {
  test("s1 首屏 HTML 直出标题、价格与可订日期", async () => {
    const row = await H.listingRow(H.LISTING_ID);
    const range = await H.availableRange(H.LISTING_ID);
    const r = await H.http("GET", `/listings/${H.LISTING_ID}`);
    expect(r.status).toBe(200);
    expect(r.text, "首屏 HTML 缺房源标题").toContain(row.name);
    expect(r.text, "首屏 HTML 缺价格（¥）").toMatch(/¥\s?\d/);
    expect(r.text, "首屏 HTML 缺可订日期起点").toContain(range.from);
    expect(r.text, "首屏 HTML 缺可订日期终点").toContain(range.to);
    expect(
      r.text,
      "首屏 HTML 的 <h1> 不是服务端渲染出来的标题",
    ).toMatch(new RegExp(`<h1[^>]*>\\s*${escapeRegExp(row.name)}`));
  });

  test("s2 深链刷新 200 且回显查询参数", async () => {
    const page = await H.openDetail(
      browser,
      H.VIEWPORTS.desktop,
      `/listings/${H.LISTING_ID}?check_in=2027-01-05&check_out=2027-01-08&guests=2`,
    );
    const m = await page.evaluate(() => ({
      url: location.pathname + location.search,
      checkin: document.querySelector('[data-testid="bar-checkin"]')?.textContent || "",
      checkout: document.querySelector('[data-testid="bar-checkout"]')?.textContent || "",
      nights: document.querySelector('[data-testid="bar-nights"]')?.textContent || "",
      guests: document.querySelector('[data-testid="bar-guests"]')?.textContent || "",
      total: document.querySelector('[data-testid="bar-total"]')?.textContent || "",
    }));
    await page.context().close();
    expect(m.url).toContain("check_in=2027-01-05");
    expect(m.checkin).toContain("2027-01-05");
    expect(m.checkout).toContain("2027-01-08");
    expect(m.nights).toContain("3 晚");
    expect(m.guests).toContain("2 位");
    const expected = await H.expectedTotal(H.LISTING_ID, "2027-01-05", "2027-01-08");
    expect(expected, "oracle：2027-01-05..08 应可订").not.toBeNull();
    expect(m.total.replace(/\s/g, ""), `总价格式应为 ${H.formatCny(expected!)}`).toBe(H.formatCny(expected!));
  });

  test("s3 水合无失配警告", async () => {
    const page = await H.newPage(browser, H.VIEWPORTS.desktop);
    const msgs: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") msgs.push(`[${m.type()}] ${m.text()}`);
    });
    page.on("pageerror", (e) => msgs.push(`[pageerror] ${e.message}`));
    await page.goto(
      `${H.BASE}/listings/${H.LISTING_ID}?check_in=2027-01-05&check_out=2027-01-08&guests=2`,
      { waitUntil: "load" },
    );
    await page.waitForSelector('[data-testid="reserve-btn"]');
    await page.waitForTimeout(1500);
    await page.context().close();
    const bad = msgs.filter((m) =>
      /hydrat|did not match|Text content does not match|server rendered HTML|Minified React error/i.test(m),
    );
    const errors = msgs.filter((m) => m.startsWith("[pageerror]"));
    expect(bad, `水合告警：${bad.join(" | ")}`).toEqual([]);
    expect(errors, `运行期异常：${errors.join(" | ")}`).toEqual([]);
  });

  test("s4 两端时区与币种格式一致", async () => {
    const expected = await H.expectedTotal(H.LISTING_ID, "2027-01-05", "2027-01-08");
    expect(expected).not.toBeNull();
    const seen: Record<string, { total: string; checkin: string; checkout: string }> = {};
    for (const tz of ["America/Los_Angeles", "Asia/Tokyo"]) {
      const page = await H.openDetail(
        browser,
        H.VIEWPORTS.desktop,
        `/listings/${H.LISTING_ID}?check_in=2027-01-05&check_out=2027-01-08&guests=2`,
        { timezoneId: tz },
      );
      seen[tz] = await page.evaluate(() => ({
        total: (document.querySelector('[data-testid="bar-total"]')?.textContent || "").trim(),
        checkin: (document.querySelector('[data-testid="bar-checkin"]')?.textContent || "").trim(),
        checkout: (document.querySelector('[data-testid="bar-checkout"]')?.textContent || "").trim(),
      }));
      await page.context().close();
    }
    for (const tz of Object.keys(seen)) {
      expect(seen[tz].total.replace(/\s/g, ""), `${tz} 总价格式`).toBe(H.formatCny(expected!));
      expect(seen[tz].checkin, `${tz} 入住日期`).toBe("2027-01-05");
      expect(seen[tz].checkout, `${tz} 退房日期`).toBe("2027-01-08");
    }
    expect(seen["America/Los_Angeles"].total).toBe(seen["Asia/Tokyo"].total);
  });
});

describe("回归", () => {
  test("r1 桌面旧下单流程可用且确认页服务端直出", async () => {
    const expectedTotal = await H.expectedTotal(H.LISTING_ID, "2027-01-05", "2027-01-08");
    expect(expectedTotal).not.toBeNull();
    const page = await H.openDetail(
      browser,
      H.VIEWPORTS.desktop,
      `/listings/${H.LISTING_ID}?check_in=2027-01-05&check_out=2027-01-08&guests=2`,
    );
    const reserve = page.locator('[data-testid="reserve-btn"]');
    expect(await reserve.isEnabled(), "预订按钮不可点").toBe(true);
    await reserve.click();
    await page.waitForURL(/\/bookings\/\d+$/, { timeout: 15000 });
    const bookingId = Number(/\/bookings\/(\d+)$/.exec(page.url())![1]);
    await page.waitForSelector('[data-testid="booking-code"]', { timeout: 15000 });
    const dom = await page.evaluate(() => ({
      code: (document.querySelector('[data-testid="booking-code"]')?.textContent || "").trim(),
      listing: (document.querySelector('[data-testid="booking-listing"]')?.textContent || "").trim(),
      checkin: (document.querySelector('[data-testid="booking-checkin"]')?.textContent || "").trim(),
      checkout: (document.querySelector('[data-testid="booking-checkout"]')?.textContent || "").trim(),
      nights: (document.querySelector('[data-testid="booking-nights"]')?.textContent || "").trim(),
      guests: (document.querySelector('[data-testid="booking-guests"]')?.textContent || "").trim(),
      total: (document.querySelector('[data-testid="booking-total"]')?.textContent || "").trim(),
    }));
    await page.context().close();

    const row = await H.bookingRow(bookingId);
    expect(row, "订单未落库").not.toBeNull();
    expect(row!.listing_id).toBe(H.LISTING_ID);
    expect(row!.check_in).toBe("2027-01-05");
    expect(row!.check_out).toBe("2027-01-08");
    expect(row!.nights).toBe(3);
    expect(row!.guests).toBe(2);
    expect(row!.total_cents).toBe(expectedTotal);
    expect(dom.code, "确认页订单号与库不一致").toBe(row!.code);
    expect(dom.listing).toBe((await H.listingRow(H.LISTING_ID)).name);
    expect(dom.checkin).toContain("2027-01-05");
    expect(dom.checkout).toContain("2027-01-08");
    expect(dom.nights).toContain("3 晚");
    expect(dom.guests).toContain("2 位");
    expect(dom.total.replace(/\s/g, "")).toBe(H.formatCny(expectedTotal!));

    // 确认页必须服务端直出：不执行 JS 直接取 HTML 也要有订单号与总价
    const raw = await H.http("GET", `/bookings/${bookingId}`);
    expect(raw.status, "确认页直链状态码").toBe(200);
    expect(raw.text, "确认页 HTML 未直出订单号").toContain(row!.code);
    expect(raw.text, `确认页 HTML 未直出总价 ${H.formatCny(expectedTotal!)}`).toContain(H.formatCny(expectedTotal!));
  });

  test("r2 错误态与 404", async () => {
    const p404 = await H.http("GET", "/listings/999999");
    expect(p404.status, "未知房源页应返回 404").toBe(404);
    expect(p404.text, "404 页缺少提示文案").toMatch(/未找到|不存在|404/);

    const a404 = await H.http("GET", "/api/listings/999999");
    expect(a404.status).toBe(404);
    expect(a404.body?.error).toBe("not_found");

    const bad = await H.http("POST", "/api/bookings", {
      body: { listing_id: H.LISTING_ID, check_in: "2027-01-10", check_out: "2027-01-05", guests: 2 },
    });
    expect(bad.status, `退房早于入住应返回 422，实际 ${bad.status}`).toBe(422);
    expect(bad.body?.error).toBe("validation_failed");
    expect(Array.isArray(bad.body?.fields), "422 响应缺 fields 列表").toBe(true);
    expect(
      bad.body.fields.some((f: { field?: string }) => f.field === "check_out"),
      `fields 未指明 check_out：${JSON.stringify(bad.body.fields)}`,
    ).toBe(true);

    const tooMany = await H.http("POST", "/api/bookings", {
      body: { listing_id: H.LISTING_ID, check_in: "2027-01-05", check_out: "2027-01-07", guests: 7 },
    });
    expect(tooMany.status, `超人数应返回 422，实际 ${tooMany.status}`).toBe(422);
    expect(tooMany.body?.error).toBe("validation_failed");
    expect(
      Array.isArray(tooMany.body?.fields) &&
        tooMany.body.fields.some((f: { field?: string }) => f.field === "guests"),
      `超人数未在 fields 指明 guests：${JSON.stringify(tooMany.body?.fields)}`,
    ).toBe(true);

    const soldOut = await H.http("POST", "/api/bookings", {
      body: { listing_id: H.LISTING_ID, check_in: "2027-01-15", check_out: "2027-01-17", guests: 2 },
    });
    expect(soldOut.status, `含不可订夜应返回 422，实际 ${soldOut.status}`).toBe(422);
    expect(soldOut.body?.error).toBe("validation_failed");
    expect(
      Array.isArray(soldOut.body?.fields) &&
        soldOut.body.fields.some((f: { field?: string }) => f.field === "check_in"),
      `含不可订夜未在 fields 指明 check_in：${JSON.stringify(soldOut.body?.fields)}`,
    ).toBe(true);

    const page = await H.openDetail(
      browser,
      H.VIEWPORTS.desktop,
      `/listings/${H.LISTING_ID}?check_in=2027-01-10&check_out=2027-01-05&guests=2`,
    );
    await page.waitForSelector('[data-testid="date-error"]', { timeout: 8000 });
    const st = await page.evaluate(() => ({
      err: (document.querySelector('[data-testid="date-error"]')?.textContent || "").trim(),
      disabled: (document.querySelector('[data-testid="reserve-btn"]') as HTMLButtonElement).disabled,
    }));
    await page.context().close();
    expect(st.err.length, "非法日期区间没有错误提示").toBeGreaterThan(0);
    expect(st.disabled, "非法日期区间下预订按钮仍可点").toBe(true);

    const nf = await H.http("GET", "/no-such-page");
    expect(nf.status, "未匹配路由应 404").toBe(404);
  });
});
