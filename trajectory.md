# trajectory.md — 构建轨迹（3 轮）

> 记录题包从 0 到六分支可复验的三轮工作：每轮做了什么、怎么验证、留下了哪些证据。

## 第 1 轮：复现六项缺陷（基线 10 红 22 绿）

**目标**：把「固定 1280 宽、全量载荷、原图直出、28px 按钮、客户端取数、无降级」六项缺陷做成能跑、
能下单、判分器能稳定复现的初始工程。

1. 搭 `staykit/`：Next.js 15.5.31 App Router + TS 5.7 + React 19 + pg 8 + sharp 0.33.5；
   `scripts/migrate.js` 建 8 张表（`cities/listings/room_types/prices/amenities/listing_amenities/reviews/bookings`），
   `scripts/seed.mjs` 固定 `SEED=20261227`：3 城市、24 民宿、96 房型、720 晚房价（锚点 `2027-01-01` 起 30 晚）、
   200 条评论、1 号房源 18 条点评与 `2027-01-15/16` 强制不可订；实测输出
   `{"seed":20261227,"cities":3,"listings":24,"room_types":96,"prices":720,"reviews":200,"listing_amenities":365,"sold_out_nights":56,"reviews_listing_1":18}`。
2. `scripts/build-images.mjs` 生成 24×5 张原图与 1080 个变体（320/640/1280 × jpg/webp/avif，连同原图共 1200 个文件），
   编码链 `resize → jpeg(78) → webp(72)/avif(45,effort1)`；实测 hero 原图 1,771,213 B、耗时约 35 s、
   `files_written:1200`。ffmpeg 合成 `public/tour.mp4`。
3. 按缺陷清单写 `main` 页面与接口（保留半适配起点，基线 10 红 22 绿）：`.page{width:1280px}` 只加
   ≤640px 预订栏 fixed 的局部媒体查询；`/api/listings/1` 已按 `Sec-CH-UA-Mobile` 分叉并带 `Vary`/ETag，
   但移动端仍返回 13 键（紧凑 11 键 + `amenities` 全文 + `price_curve`）；`Gallery.tsx` 画廊有 srcset、
   首图走 `heroMode="original"` 直出 `/media/originals/1/hero.jpg`；按钮 28px；详情页 `"use client"` +
   `useEffect` 取数（首屏只有「加载中…」）；`createBooking` 只校验格式与房源存在，不校验日期先后/库存/人数；
   未知房源页由客户端渲染 200 的「房源不存在」而非 404。
4. 写 `verifier/` 8 文件 32 例（b1–b6、h1–h6、i1–i6、t1–t4、d1–d4、s1–s4、r1–r2），
   `global-setup.mts` 负责重建库、迁移、灌种子、生成图片、起 `next start -p 8206`。
   调试中修掉两个夹具问题：① 载荷字节比初测仅 1.86（< 2.0），把种子长描述扩到 19 段约 885 字后
   桌面 6221 B / 移动 2755 B → 比 2.26（参考解紧凑集后 458 B，比 13.58）；② HTTP 客户端逐请求
   `connection: close`，避免 keep-alive 下用例间 `resetDb` 拉长空闲后偶发 ECONNRESET 假红。
5. 基线实测（`evidence/runs/1_baseline_main.txt`）：**10 failed / 22 passed**，按组与设计一致——
   b1（tablet `scrollWidth=1288`）、b5、h1（移动仍下发 13 项设施）、i3（首图指向 `/media/originals/`）、
   t1（19 个目标 <44×44）、t3、d3、s1（首屏 HTML 无房源标题）、r1（确认页 HTML 无订单号）、r2（未知房源 200）。

**遗留**：`main` 提交为 `staykit: 初始工程 + verifier 32 例（基线 10 红 22 绿）`。

## 第 2 轮：断点布局与设备裁剪改造（solution-ref 首版）

**目标**：在不动 verifier 的前提下，让参考解把断点布局 6 例与设备裁剪 6 例全部转绿。

1. `lib/headers.ts`（`deviceHints()` 读 `next/headers`）、`lib/payload.ts`（`compactPayload` 11 键 +
   `shapeListingPayload` 按 `hints.mobile` 追加 6 键）、`lib/queries.ts`（把 DB 读取集中成
   `loadListingSource/loadBooking` 等）；`lib/device.ts` 的 `readHints` 改为只认 `Sec-CH-UA-Mobile`，
   不拿 UA 兜底；`/api/listings/[id]` 输出 `Vary: Sec-CH-UA-Mobile, Save-Data, Accept` 与按提示头分叉的 ETag。
2. `globals.css` 去掉固定 1280：`.page{width:100%;max-width:1280px}`、`.layout` 两列 grid 且 ≤900px 单列、
   `.title` 两行 line-clamp、`.gallery` 两列且 ≤640px 单列、`.date-strip{overflow-x:auto}`、
   全交互目标 ≥44px、≤640px 预订栏 `fixed` 底部 + `body` 留白。
3. 首次全量判分 31/32：唯一失败 b5「桌面列数 2 应不小于 3」——评论网格最初用
   `repeat(auto-fill, minmax(280px,1fr))`，但网格在 `.card` 内（内容宽 830px），`(830+12)/(280+12)=2.88`
   只排得下 2 列；改成显式列数后先按视口媒体查询（641/1200 断点）验证 32/32，再改为
   `.card{container-type:inline-size}` + `@container (min-width:600px/760px)` 的容器查询版，
   使手机 1 列、平板 2 列、桌面 3 列，再跑 32/32。
4. 设备裁剪实测（`evidence/contract_solution.json`）：移动 458 B / 11 键，桌面 6221 B / 17 键，
   比 13.583；`Vary` 含 `Sec-CH-UA-Mobile, Save-Data, Accept`；ETag 移动 `cbd481f6…` ≠ 桌面 `aa8eb2e1…`。
   同时发现并修掉 `next.config` 相关的一个坑：`PriceCalendar` 若保留 `"use client"`，其脚本会带
   `pk-price-calendar` 标识导致 d3 失败——改成服务端组件，仅在 `Save-Data` 关闭时渲染。

**结果**：`solution-ref` 32/32（`evidence/runs/2_solution_ref.txt`）；此时尚未做第二实现与规避样本。

## 第 3 轮：图片变体、触控降级、服务端直出与水合回归

**目标**：补齐图片 6 例、触控 4 例、降级 4 例、服务端与水合 4 例、回归 2 例，并给出第二实现、
三类规避与全部证据。

1. 图片：`lib/media.ts`（三档宽度、`pickFormat` 按 Accept 选 avif/webp/jpg、`readVariant` 读预生成文件、
   `readOriginal` 回退）；`Gallery.tsx` 首图 `/img/<id>/hero/1280` + 三档 `srcset` + `fetchPriority="high"`，
   其余 `/640` + `loading="lazy"`，`Save-Data` 只留 320 档；`app/img/...` 路由统一走 `lib/media.ts`，
   非三档宽度（如 `/img/1/hero/2000`）回退原图。i2 实测 avif 由 sharp 识别为 heif 且宽 640、字节 < jpg。
2. 触控与降级：拆出 `SiteHeader/SiteFooter/VideoHero/DateStrip/GuestStepper/BookingPanel`，
   日期按钮 64×56、步进 44×44、预订按钮 min 44×96；`BookingPanel` 处理非法区间（`date-error`）与
   含不可订夜（禁用提交）；`page.tsx` 在 `Save-Data` 时不渲染 `VideoHero` 与 `PriceCalendar`。
3. 服务端直出：`app/listings/[id]/page.tsx` 改服务端组件（`force-dynamic`），直接读库 + 载荷渲染，
   删 `DetailClient.tsx`；`app/bookings/[id]/page.tsx` 直出订单，删 `BookingClient.tsx`；
   新增 `app/listings/[id]/not-found.tsx`；`lib/bookings.ts` 的 `createBooking` 补 422
   `validation_failed`（`check_out`/`guests`/`check_in` 三字段）。
4. 第二实现 `alt-ref`：评论网格改视口媒体查询（641/1200）；`lib/media.ts` 改按需 sharp 生成 +
   进程内 `Map` 缓存。首轮哈希比对 15/18 不一致，定位为两处参数差（先 `jpeg(78)` 再转 webp/avif；
   `resize` 未允许放大到 1280），对齐后 `evidence/variant_hash_compare.txt` **18/18 SAME**；
   三宽截图 `evidence/screenshot_hashes.txt` solution 与 alt 逐字节同哈希；`alt-ref` 32/32。
5. 三类规避（都基于 `solution-ref`）：
   - `evade-1` 固定 1280 宽 + `transform: scale()`：首轮发现 `scrollWidth` 因缩放后可视盒=视口而通过，
     于是给 b1 增加「页面根节点 `offsetWidth ≤ innerWidth+1` 且右边界 ≤ 视口」两条断言（main 的 verifier
     一并修订，三分支 rebase 后复跑）；evade-1 变为 8 红（b1 b2 b3 b5 t1–t4），b1 报错
     `phone 布局宽度 offsetWidth=1280 超出视口 360`。
   - `evade-2` 图片只改 CSS 宽度、地址仍是原图、无 srcset：4 红（i1 i3 d2 d4）。
   - `evade-3` 详情页改回客户端 `useEffect` 取数：10 红（s1 r2 d1 d2 d3 b2 b5 t1 t2 t3），
     其中 s1 首屏 HTML 只有「加载中…」、r2 未知房源 200 非 404。
6. 汇总证据：`evidence/runs/` 六份原始判分（去 ANSI）、`contract_compare.txt`、
   `variant_hash_compare.txt`、`layout_compare.txt`、`seed.json`、`images_build.json`、`versions.txt`、
   全新克隆复验（`evidence/clone/`）；`MANIFEST.sha256` 按各分支自有文件集重算并 `sha256sum -c` 全 OK。
7. 2026-12-29 复核修整：verifier 补齐契约与断言之间的缺口——h4 增验 `Vary` 的 `save-data`/`accept` 与
   `Cache-Control: private, max-age=30`，h1 增验移动恰 11 键、h6 增验桌面恰 17 键，r2 增验超人数（`guests`）与
   含不可订夜（`check_in`）两类 422；注释章节引用改对（判分器 `§4`、图片契约 `§3.4`）。文档修正：
   1 号房源长描述 19 段、`120 张原图 + 1080 个变体 = 1200 个文件`、图片首次生成证据改指
   `evidence/clone/baseline_main.txt:8`、`POST /api/bookings` 201 响应字段按实现改写，并在 TASK §3.6
   补全判分依赖的 DOM 锚点表。六分支判分与全新克隆复验全部重跑，证据行号与耗时按重跑结果更新。
