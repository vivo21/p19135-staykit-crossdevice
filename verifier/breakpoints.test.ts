// b1–b6 断点布局（TASK §4）：三宽不横滚、日期条只在条内横滑、预订栏手机底部固定而桌面右栏、
// 长标题省略不撑破、评论网格列数随宽度变化、页脚折行不溢出。判分用 Playwright 真实布局测量。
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

const VPS = [
  ["phone", H.VIEWPORTS.phone],
  ["tablet", H.VIEWPORTS.tablet],
  ["desktop", H.VIEWPORTS.desktop],
] as const;

describe("断点布局", () => {
  test("b1 三宽下页面不横向滚动", async () => {
    for (const [name, vp] of VPS) {
      const page = await H.openDetail(browser, vp);
      const m = await page.evaluate(() => {
        // 布局宽度看 offsetWidth：transform/zoom 缩放不会改变它，
        // 能识别「固定宽桌面稿再整体缩小」这类绕横滚的写法。
        const root = (document.querySelector(".page") || document.body.firstElementChild) as HTMLElement | null;
        return {
          doc: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
          rootLayoutW: root ? root.offsetWidth : 0,
          rootRight: root ? root.getBoundingClientRect().right : 0,
          w: window.innerWidth,
        };
      });
      await page.context().close();
      expect(m.doc, `${name} documentElement.scrollWidth=${m.doc} > innerWidth=${m.w}`).toBeLessThanOrEqual(m.w + 1);
      expect(m.body, `${name} body.scrollWidth=${m.body} > innerWidth=${m.w}`).toBeLessThanOrEqual(m.w + 1);
      expect(
        m.rootLayoutW,
        `${name} 布局宽度 offsetWidth=${m.rootLayoutW} 超出视口 ${m.w}（固定宽度再缩放不算适配）`,
      ).toBeLessThanOrEqual(m.w + 1);
      expect(m.rootRight, `${name} 页面根节点右边界 ${m.rootRight} 超出视口 ${m.w}`).toBeLessThanOrEqual(m.w + 1);
    }
  });

  test("b2 日期条只在条内横滑", async () => {
    for (const [name, vp] of VPS) {
      const page = await H.openDetail(browser, vp);
      const m = await page.evaluate(() => {
        const strip = document.querySelector('[data-testid="date-strip"]') as HTMLElement | null;
        if (!strip) return null;
        const r = strip.getBoundingClientRect();
        const pr = strip.parentElement!.getBoundingClientRect();
        return {
          clientW: strip.clientWidth,
          scrollW: strip.scrollWidth,
          right: r.right,
          parentRight: pr.right,
          w: window.innerWidth,
        };
      });
      if (!m) {
        await page.context().close();
        throw new Error(`${name} 缺少日期条 [data-testid="date-strip"]`);
      }
      if (name === "phone") {
        expect(m.clientW, "日期条自身宽度超出视口").toBeLessThanOrEqual(m.w + 1);
        expect(m.scrollW, `日期条未在条内横滑（scrollWidth=${m.scrollW} clientWidth=${m.clientW}）`).toBeGreaterThan(m.clientW + 20);
        expect(m.right, "日期条溢出所在容器").toBeLessThanOrEqual(m.parentRight + 1);
        const scrolled = await page.evaluate(() => {
          const strip = document.querySelector('[data-testid="date-strip"]') as HTMLElement;
          strip.scrollLeft = 120;
          return { sl: strip.scrollLeft, sx: window.scrollX };
        });
        expect(scrolled.sl, "日期条无法在条内滚动").toBeGreaterThan(60);
        expect(scrolled.sx, "滚动日期条带动了整页横向滚动").toBe(0);
      }
      await page.context().close();
    }
  });

  test("b3 预订栏手机底部固定、桌面在右栏", async () => {
    const phone = await H.openDetail(browser, H.VIEWPORTS.phone);
    const pm = await phone.evaluate(() => {
      const bar = document.querySelector('[data-testid="booking-bar"]') as HTMLElement;
      const cs = getComputedStyle(bar);
      const r = bar.getBoundingClientRect();
      return { pos: cs.position, bottom: r.bottom, left: r.left, right: r.right, w: window.innerWidth, h: window.innerHeight };
    });
    await phone.context().close();
    expect(pm.pos, "手机预订栏未固定在视口").toBe("fixed");
    expect(Math.abs(pm.bottom - pm.h), `手机预订栏底边 ${pm.bottom} 未贴住视口底部 ${pm.h}`).toBeLessThanOrEqual(2);
    expect(pm.left, "手机预订栏未贴左边界").toBeLessThanOrEqual(1);
    expect(pm.right, "手机预订栏未铺满宽度").toBeGreaterThanOrEqual(pm.w - 1);

    const desk = await H.openDetail(browser, H.VIEWPORTS.desktop);
    const dm = await desk.evaluate(() => {
      const bar = document.querySelector('[data-testid="booking-bar"]') as HTMLElement;
      const cs = getComputedStyle(bar);
      const r = bar.getBoundingClientRect();
      return { pos: cs.position, x: r.left, right: r.right, w: window.innerWidth };
    });
    await desk.context().close();
    expect(dm.pos, "桌面预订栏不应固定在视口底部").not.toBe("fixed");
    expect(dm.x, `桌面预订栏 x=${dm.x} 不在右栏（应 ≥ 900）`).toBeGreaterThanOrEqual(900);
    expect(dm.right, `桌面预订栏右边界 ${dm.right} 超出视口 ${dm.w}`).toBeLessThanOrEqual(dm.w + 1);
  });

  test("b4 长标题省略不撑破布局", async () => {
    for (const [name, vp] of VPS) {
      const page = await H.openDetail(browser, vp);
      const m = await page.evaluate(() => {
        const t = document.querySelector('[data-testid="listing-title"]') as HTMLElement | null;
        if (!t) return null;
        const r = t.getBoundingClientRect();
        const pr = t.parentElement!.getBoundingClientRect();
        const cs = getComputedStyle(t);
        const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        return { right: r.right, parentRight: pr.right, height: r.height, lineH, text: t.textContent || "" };
      });
      await page.context().close();
      if (!m) throw new Error(`${name} 缺少标题 [data-testid="listing-title"]`);
      expect(m.text.length, "标题不是长标题，用例失去意义").toBeGreaterThan(20);
      expect(m.right, `${name} 标题右边界 ${m.right} 溢出父容器 ${m.parentRight}`).toBeLessThanOrEqual(m.parentRight + 1);
      expect(m.height, `${name} 标题高度 ${m.height} 超过两行（行高 ${m.lineH}）`).toBeLessThanOrEqual(m.lineH * 2 + 6);
    }
  });

  test("b5 评论网格列数随宽度变化", async () => {
    const got: Record<string, number> = {};
    for (const [name, vp] of VPS) {
      const page = await H.openDetail(browser, vp);
      const cols = await page.evaluate(() => {
        const g = document.querySelector('[data-testid="reviews-grid"]') as HTMLElement | null;
        if (!g) return null;
        const tpl = getComputedStyle(g).gridTemplateColumns;
        return { n: tpl.split(" ").filter((x) => x && x !== "none").length, cards: g.querySelectorAll(".review-card").length };
      });
      await page.context().close();
      if (!cols) throw new Error(`${name} 缺少评论网格 [data-testid="reviews-grid"]`);
      expect(cols.cards, `${name} 评论卡片数 ${cols.cards} 不足`).toBeGreaterThanOrEqual(6);
      got[name] = cols.n;
    }
    expect(got.phone, `手机列数 ${got.phone} 应为 1`).toBe(1);
    expect(got.tablet, `平板列数 ${got.tablet} 应为 2`).toBe(2);
    expect(got.desktop, `桌面列数 ${got.desktop} 应不小于 3`).toBeGreaterThanOrEqual(3);
  });

  test("b6 页脚折行不溢出", async () => {
    for (const [name, vp] of VPS) {
      const page = await H.openDetail(browser, vp);
      const m = await page.evaluate(() => {
        const f = document.querySelector('[data-testid="footer"]') as HTMLElement | null;
        if (!f) return null;
        const fr = f.getBoundingClientRect();
        const kids = Array.from(f.children).map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right };
        });
        return { scrollW: f.scrollWidth, clientW: f.clientWidth, left: fr.left, right: fr.right, kids };
      });
      await page.context().close();
      if (!m) throw new Error(`${name} 缺少页脚 [data-testid="footer"]`);
      expect(m.scrollW, `${name} 页脚内容横向溢出（scrollWidth=${m.scrollW} clientWidth=${m.clientW}）`).toBeLessThanOrEqual(m.clientW + 1);
      for (const k of m.kids) {
        expect(k.left, `${name} 页脚子项越出左边界`).toBeGreaterThanOrEqual(m.left - 1);
        expect(k.right, `${name} 页脚子项越出右边界`).toBeLessThanOrEqual(m.right + 1);
      }
    }
  });
});
