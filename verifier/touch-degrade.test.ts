// t1–t4 触控（TASK §7）：交互目标 ≥ 44×44、相邻可点区间距 ≥ 8、人数与日期选择器可点、
// 视口不禁用缩放且底栏不遮内容。
// d1–d4 降级（TASK §7）：Save-Data 开启时不出自动播放视频、图片只取 320 档、不下发价格日历脚本；
// 关闭后恢复完整资源。
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Browser } from "playwright-core";
import * as H from "./harness";

let browser: Browser;
const SAVE_ON = { "Save-Data": "on" };
const SAVE_OFF = { "Save-Data": "off" };

beforeAll(async () => {
  browser = await H.launchBrowser();
  await H.resetDb();
}, 240000);

afterAll(async () => {
  await browser?.close();
  await H.closePool();
});

describe("触控", () => {
  test("t1 交互目标不小于 44×44 像素", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone);
    const items = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('button, a[href], [role="button"], input, select, textarea'));
      return els
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            testid: el.getAttribute("data-testid") || "",
            text: (el.textContent || "").trim().slice(0, 12),
            w: Math.round(r.width * 10) / 10,
            h: Math.round(r.height * 10) / 10,
          };
        });
    });
    await page.context().close();
    expect(items.length, "手机页交互元素数量异常").toBeGreaterThanOrEqual(10);
    const bad = items.filter((i) => i.w < 44 - 0.5 || i.h < 44 - 0.5);
    expect(
      bad,
      `以下交互目标小于 44×44：${JSON.stringify(bad.slice(0, 8).map((b) => ({ id: b.testid || b.text, w: b.w, h: b.h })))}`,
    ).toEqual([]);
  });

  test("t2 相邻可点区间距不小于 8 像素", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone);
    const gaps = await page.evaluate(() => {
      const groups: [string, Element[]][] = [
        ["date-strip", Array.from(document.querySelectorAll('[data-testid="date-strip"] button'))],
        ["stepper", Array.from(document.querySelectorAll(".stepper-btn"))],
        ["nav", Array.from(document.querySelectorAll(".topbar a"))],
      ];
      const out: { group: string; gap: number }[] = [];
      for (const [name, els] of groups) {
        const rects = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
        for (let i = 1; i < rects.length; i++) {
          const a = rects[i - 1];
          const b = rects[i];
          out.push({ group: name, gap: Math.max(b.left - a.right, b.top - a.bottom) });
        }
      }
      return out;
    });
    await page.context().close();
    expect(gaps.length, "可检查的相邻目标对过少").toBeGreaterThan(5);
    const bad = gaps.filter((g) => g.gap < 8 - 0.5);
    expect(bad, `相邻目标间距不足 8px：${JSON.stringify(bad.slice(0, 6))}`).toEqual([]);
  });

  test("t3 人数与日期选择器可点且尺寸达标", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone);
    const plus = await page.locator('[data-testid="guest-plus"]').first().boundingBox();
    const date5 = await page.locator('[data-testid="date-2027-01-05"]').first().boundingBox();
    expect(plus, "缺少加人按钮 [data-testid=\"guest-plus\"]").not.toBeNull();
    expect(date5, "缺少日期按钮 [data-testid=\"date-2027-01-05\"]").not.toBeNull();
    expect(plus!.width, `加人按钮宽 ${plus!.width} < 44`).toBeGreaterThanOrEqual(44 - 0.5);
    expect(plus!.height, `加人按钮高 ${plus!.height} < 44`).toBeGreaterThanOrEqual(44 - 0.5);
    expect(date5!.width, `日期按钮宽 ${date5!.width} < 44`).toBeGreaterThanOrEqual(44 - 0.5);
    expect(date5!.height, `日期按钮高 ${date5!.height} < 44`).toBeGreaterThanOrEqual(44 - 0.5);

    const before = (await page.locator('[data-testid="guest-count"]').innerText()).trim();
    await page.locator('[data-testid="guest-plus"]').click();
    await page.waitForFunction(
      (prev) => (document.querySelector('[data-testid="guest-count"]')?.textContent || "").trim() !== prev,
      before,
      { timeout: 5000 },
    );
    const after = (await page.locator('[data-testid="guest-count"]').innerText()).trim();
    expect(Number(after), `人数未递增（${before} → ${after}）`).toBe(Number(before) + 1);

    await page.locator('[data-testid="date-2027-01-05"]').click();
    await page.locator('[data-testid="date-2027-01-07"]').click();
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="bar-checkout"]')?.textContent || "").includes("2027-01-07"),
      undefined,
      { timeout: 5000 },
    );
    const barText = await page.locator('[data-testid="booking-bar"]').innerText();
    expect(barText, "预订栏未显示所选入住日期").toContain("2027-01-05");
    expect(barText, "预订栏未显示所选退房日期").toContain("2027-01-07");
    expect(barText, "预订栏未显示晚数").toContain("2 晚");
    await page.context().close();
  });

  test("t4 不禁用缩放且底栏不遮内容", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone);
    const meta = await page.evaluate(
      () => document.querySelector('meta[name="viewport"]')?.getAttribute("content") || "",
    );
    expect(meta, "缺少 viewport meta").toContain("width=device-width");
    expect(meta, `viewport 禁用了用户缩放：${meta}`).not.toMatch(/user-scalable\s*=\s*no/i);
    expect(meta, `viewport 把最大缩放锁死在 1：${meta}`).not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/i);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="booking-bar"]') as HTMLElement;
      const footer = document.querySelector('[data-testid="footer"]') as HTMLElement;
      return { barTop: bar.getBoundingClientRect().top, footerBottom: footer.getBoundingClientRect().bottom };
    });
    await page.context().close();
    expect(m.footerBottom, `页脚底边 ${m.footerBottom} 被底栏（顶边 ${m.barTop}）遮住`).toBeLessThanOrEqual(m.barTop + 1);
  });
});

describe("省流降级", () => {
  test("d1 省流模式下首屏无自动播放视频", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone, `/listings/${H.LISTING_ID}`, {
      extraHTTPHeaders: SAVE_ON,
    });
    const v = await page.evaluate(() => {
      const vids = Array.from(document.querySelectorAll("video"));
      return {
        count: vids.length,
        autoplay: vids.filter((v) => v.hasAttribute("autoplay") || (v as HTMLVideoElement).autoplay).length,
      };
    });
    await page.context().close();
    expect(v.autoplay, `省流模式下仍有 ${v.autoplay} 个自动播放视频（共 ${v.count} 个 video）`).toBe(0);
  });

  test("d2 省流模式下图片只取 320 档", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone, `/listings/${H.LISTING_ID}`, {
      extraHTTPHeaders: SAVE_ON,
    });
    const imgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="gallery"] img')).map((el) => ({
        src: el.getAttribute("src") || "",
        srcset: el.getAttribute("srcset") || "",
        current: (el as HTMLImageElement).currentSrc,
      })),
    );
    await page.context().close();
    expect(imgs.length, "图集图片数量不足").toBeGreaterThanOrEqual(5);
    for (const im of imgs) {
      expect(im.src, `省流模式下 src 不是 320 档：${im.src}`).toMatch(/\/320$/);
      expect(im.srcset, `省流模式下 srcset 含非 320 档：${im.srcset}`).not.toMatch(/\/(640|1280) /);
      expect(im.srcset, `省流模式下 srcset 缺 320 档：${im.srcset}`).toMatch(/\/320 320w/);
      expect(im.current, `省流模式下实际加载的不是 320 档：${im.current}`).toMatch(/\/320$/);
    }
  });

  test("d3 省流模式下不下发价格日历脚本", async () => {
    const html = (
      await H.http("GET", `/listings/${H.LISTING_ID}`, {
        headers: { ...SAVE_ON, "sec-ch-ua-mobile": "?1" },
      })
    ).text;
    expect(html, "省流模式 HTML 仍含价格日历标记").not.toContain('data-testid="price-calendar"');
    expect(html, "省流模式 HTML 仍含价格曲线字段").not.toContain("price_curve");

    const srcs = Array.from(html.matchAll(/<script[^>]+src="([^"]+)"/g)).map((m) => m[1]);
    for (const s of srcs) {
      const r = await H.http("GET", s.startsWith(H.BASE) ? s.slice(H.BASE.length) : s);
      expect(r.text.includes("pk-price-calendar"), `脚本 ${s} 仍包含价格日历组件代码`).toBe(false);
    }

    const page = await H.openDetail(browser, H.VIEWPORTS.phone, `/listings/${H.LISTING_ID}`, {
      extraHTTPHeaders: SAVE_ON,
    });
    const has = await page.evaluate(() => Boolean(document.querySelector('[data-testid="price-calendar"]')));
    await page.context().close();
    expect(has, "省流模式下仍渲染了价格日历").toBe(false);
  });

  test("d4 关闭省流后恢复完整资源", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.phone, `/listings/${H.LISTING_ID}`, {
      extraHTTPHeaders: SAVE_OFF,
    });
    const m = await page.evaluate(() => {
      const vid = document.querySelector('[data-testid="hero-video"]') as HTMLVideoElement | null;
      const cal = document.querySelector('[data-testid="price-calendar"]');
      const imgs = Array.from(document.querySelectorAll('[data-testid="gallery"] img')).map((el) => ({
        src: el.getAttribute("src") || "",
        srcset: el.getAttribute("srcset") || "",
      }));
      return {
        video: Boolean(vid),
        autoplay: vid ? vid.hasAttribute("autoplay") : false,
        cal: Boolean(cal),
        gallery: imgs.filter((i) => /gallery-/.test(i.src)),
      };
    });
    await page.context().close();
    expect(m.video, "关闭省流后缺少首屏视频 [data-testid=\"hero-video\"]").toBe(true);
    expect(m.autoplay, "首屏视频未开启自动播放").toBe(true);
    expect(m.cal, "关闭省流后缺少价格日历 [data-testid=\"price-calendar\"]").toBe(true);
    expect(m.gallery.length).toBeGreaterThanOrEqual(4);
    for (const g of m.gallery) {
      expect(g.srcset, `关闭省流后画廊图 srcset 缺 320 档：${g.srcset}`).toMatch(/\/320 320w/);
      expect(g.srcset, `关闭省流后画廊图 srcset 缺 640 档：${g.srcset}`).toMatch(/\/640 640w/);
      expect(g.srcset, `关闭省流后画廊图 srcset 缺 1280 档：${g.srcset}`).toMatch(/\/1280 1280w/);
    }
  });
});
