// i1–i6 图片变体（TASK §7）：三档 srcset、内容协商 AVIF/WebP、首屏不直出原图、
// 未预生成宽度回退原图、宽高属性防跳动、非首图懒加载。
import fs from "node:fs";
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

describe("图片变体", () => {
  test("i1 画廊图 srcset 含 320 / 640 / 1280 三档", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.desktop);
    const imgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="gallery"] img')).map((el) => ({
        src: el.getAttribute("src") || "",
        srcset: el.getAttribute("srcset") || "",
      })),
    );
    await page.context().close();
    const gallery = imgs.filter((i) => /gallery-/.test(i.src));
    expect(gallery.length, "画廊图数量不足 4 张").toBeGreaterThanOrEqual(4);
    for (const img of gallery) {
      expect(img.srcset, `画廊图缺 srcset：${img.src}`).toMatch(/\/320 320w/);
      expect(img.srcset, `画廊图 srcset 缺 640 档：${img.srcset}`).toMatch(/\/640 640w/);
      expect(img.srcset, `画廊图 srcset 缺 1280 档：${img.srcset}`).toMatch(/\/1280 1280w/);
    }
  });

  test("i2 图片按 Accept 内容协商返回 AVIF 或 WebP", async () => {
    const url = `/img/${H.LISTING_ID}/gallery-1/640`;
    const avif = await H.http("GET", url, { headers: { accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" } });
    expect(avif.status).toBe(200);
    expect(avif.headers.get("content-type"), "Accept 含 avif 未返回 AVIF").toBe("image/avif");
    const avifMeta = await H.imageMeta(avif.buf);
    expect(avifMeta.format, "AVIF 响应解码格式不对").toBe("heif");
    expect(avifMeta.width, "AVIF 响应宽度不是 640").toBe(640);

    const webp = await H.http("GET", url, { headers: { accept: "image/webp,image/*,*/*;q=0.8" } });
    expect(webp.status).toBe(200);
    expect(webp.headers.get("content-type"), "Accept 含 webp 未返回 WebP").toBe("image/webp");
    const webpMeta = await H.imageMeta(webp.buf);
    expect(webpMeta.format).toBe("webp");
    expect(webpMeta.width).toBe(640);

    const jpg = await H.http("GET", url, { headers: { accept: "image/jpeg" } });
    expect(jpg.status).toBe(200);
    expect(jpg.headers.get("content-type"), "只接受 jpeg 时未回退 JPEG").toBe("image/jpeg");
    const jpgMeta = await H.imageMeta(jpg.buf);
    expect(jpgMeta.format).toBe("jpeg");
    expect(jpgMeta.width).toBe(640);
    expect(avif.bytes, "AVIF 变体体积异常").toBeGreaterThan(300);
    expect(avif.bytes, "AVIF 变体不应比 JPEG 还大").toBeLessThan(jpg.bytes);
  });

  test("i3 首屏不直出原图", async () => {
    const html = (await H.http("GET", `/listings/${H.LISTING_ID}`, { headers: { "sec-ch-ua-mobile": "?0" } })).text;
    expect(html, "首屏 HTML 出现原图路径 /media/originals/").not.toContain("/media/originals/");

    const page = await H.openDetail(browser, H.VIEWPORTS.desktop);
    const hero = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="hero-image"]') as HTMLImageElement | null;
      if (!el) return null;
      return {
        src: el.getAttribute("src") || "",
        srcset: el.getAttribute("srcset") || "",
        current: el.currentSrc,
        naturalW: el.naturalWidth,
      };
    });
    await page.context().close();
    if (!hero) throw new Error("缺少首图 [data-testid=\"hero-image\"]");
    expect(hero.src, "首图 src 仍指向原图").not.toContain("/media/originals/");
    expect(hero.srcset, `首图缺三档 srcset：${hero.srcset}`).toMatch(/\/320 320w/);
    expect(hero.srcset).toMatch(/\/1280 1280w/);
    expect(hero.current, "首图实际加载的是原图").not.toContain("/media/originals/");
    expect(hero.naturalW, "首图实际解码宽度异常").toBeLessThanOrEqual(1280);
  });

  test("i4 未预生成的宽度回退原图", async () => {
    const origSize = fs.statSync(H.originalFile(H.LISTING_ID, "hero")).size;
    expect(origSize, `主图原图 ${origSize}B 不足 1MB`).toBeGreaterThan(1_000_000);

    const r = await H.http("GET", `/img/${H.LISTING_ID}/hero/2000`, {
      headers: { accept: "image/avif,image/webp,*/*" },
    });
    expect(r.status, "回退响应状态码").toBe(200);
    expect(r.headers.get("content-type"), "回退的不是原图类型").toBe("image/jpeg");
    expect(r.bytes, `回退字节数 ${r.bytes} 与原图 ${origSize} 不一致`).toBe(origSize);
  });

  test("i5 图片带宽高属性且比例与真实一致", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.desktop);
    await page.evaluate(() => {
      for (const img of Array.from(document.images)) img.loading = "eager";
      window.scrollTo(0, document.body.scrollHeight);
    });
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll('[data-testid="gallery"] img')).every((el) => {
        const img = el as HTMLImageElement;
        return img.complete && img.naturalWidth > 0;
      }),
      undefined,
      { timeout: 20000 },
    );
    const imgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="gallery"] img')).map((el) => {
        const img = el as HTMLImageElement;
        const r = img.getBoundingClientRect();
        return {
          src: img.getAttribute("src") || "",
          attrW: Number(img.getAttribute("width")),
          attrH: Number(img.getAttribute("height")),
          natW: img.naturalWidth,
          natH: img.naturalHeight,
          boxW: r.width,
          boxH: r.height,
        };
      }),
    );
    await page.context().close();
    expect(imgs.length, "画廊图数量不足").toBeGreaterThanOrEqual(5);
    for (const im of imgs) {
      expect(im.attrW, `缺 width 属性：${im.src}`).toBeGreaterThan(0);
      expect(im.attrH, `缺 height 属性：${im.src}`).toBeGreaterThan(0);
      expect(im.natW, `图片未加载：${im.src}`).toBeGreaterThan(0);
      const attrRatio = im.attrW / im.attrH;
      const natRatio = im.natW / im.natH;
      expect(
        Math.abs(attrRatio - natRatio),
        `宽高属性比例 ${attrRatio.toFixed(3)} 与真实比例 ${natRatio.toFixed(3)} 不一致（${im.src}）`,
      ).toBeLessThan(0.02);
      expect(
        Math.abs(im.boxW / im.boxH - natRatio),
        `渲染比例 ${(im.boxW / im.boxH).toFixed(3)} 与真实比例 ${natRatio.toFixed(3)} 不一致（${im.src}）`,
      ).toBeLessThan(0.03);
    }
  });

  test("i6 非首图懒加载、首图立即加载", async () => {
    const page = await H.openDetail(browser, H.VIEWPORTS.desktop);
    const imgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="gallery"] img')).map((el) => ({
        src: el.getAttribute("src") || "",
        loading: el.getAttribute("loading") || "",
      })),
    );
    await page.context().close();
    const hero = imgs.find((i) => /hero/.test(i.src));
    expect(hero, "缺少首图").toBeTruthy();
    expect(hero!.loading, "首图不应懒加载").not.toBe("lazy");
    const gallery = imgs.filter((i) => /gallery-/.test(i.src));
    expect(gallery.length).toBeGreaterThanOrEqual(4);
    for (const g of gallery) {
      expect(g.loading, `非首图未懒加载：${g.src}`).toBe("lazy");
    }
  });
});
