# staykit 民宿预订详情门户跨端适配：Next.js 15 App Router + Playwright 三断点题包（专家 · 32 例 verifier）

> 单号 19135 · 三座城市、24 家民宿、96 个房型、720 晚房价、200 条评论与全部图片均为题包内合成数据
> （SEED=20261227），无真实房源与住客信息。判分器 32 例全部是程序化断言（Playwright 实测布局 +
> HTTP 契约 + 数据库 oracle），没有人工判定。

## 1. 题目背景

`staykit` 是一个民宿预订详情门户：首页列 24 家民宿，详情页 `/listings/[id]` 展示图集、介绍、设施、
价格日历、住客点评与预订面板，提交后跳到 `/bookings/[id]` 确认页。**初始工程（`main`）能跑、能下单，
但跨端适配只做了一半**：`verifier/` 32 例基线 **10 红 22 绿**，实际缺口是：

- **布局**：`.page { width: 1280px }`，只有 ≤640px 一条把预订栏固定到底部的媒体查询；平板 768 下
  `documentElement.scrollWidth=1288` 横向溢出；评论网格写死 `repeat(4, 1fr)`，详情页只渲染载荷里的
  点评预览（移动 0 条、桌面 3 条），而契约要求各宽 ≥6 张卡片且列数 1 / 2 / ≥3（b1、b5 红）。
- **设备裁剪**：接口已按 `Sec-CH-UA-Mobile` 分叉，带 `Vary: Sec-CH-UA-Mobile, Save-Data, Accept`、
  ETag 与 `Cache-Control: private, max-age=30`；但移动端只省掉长描述、房东与点评等字段，仍照发 13 项
  设施全文与 30 晚价格曲线（共 13 键，契约要求恰 11 键），`lib/device.ts` 还会用 UA 兜底（h1 红）。
- **图片**：画廊已用 `/img/...` 三档 `srcset` 并按 `Accept` 协商格式；但详情页首图传 `heroMode="original"`，
  直出 `/media/originals/1/hero.jpg`（1,771,213 B 原图），也没有 `fetchPriority`（i3 红）。
- **触控**：顶栏链接与导航、日期按钮（56×28）、人数步进（28×28）低于 44×44（t1、t3 红）。
- **降级**：`Save-Data: on` 时首屏视频已不渲染、图片已只取 320 档；但价格日历仍照常渲染，
  `PriceCalendar.tsx` 仍是 `"use client"`、带 `pk-price-calendar` 标记的脚本会随页面下发（d3 红）。
- **服务端渲染与回归**：详情页是 `"use client"` 外壳（`DetailClient.tsx`），`useEffect` 里
  `fetch("/api/listings/1")` 后才渲染，首屏 HTML 只有「加载中…」（s1 红）；`/listings/999999` 不存在时
  页面仍以 200 渲染「房源不存在」而非 404，`POST /api/bookings` 只校验格式与房源存在，不校验日期先后、
  库存与人数上限（r2 红）；确认页 `BookingClient.tsx` 同样客户端取数，首屏 HTML 无订单号（r1 红）。

**任务**：按本文件第 3–4 节的契约与判分口径改造 `main`，把这 10 个红例转绿并保持其余 22 例通过，
使 `verifier/` 七组 32 例全绿：

1. **断点布局**：360 / 768 / 1440 三宽下整页不横向滚动、布局宽度不超视口；日期条只在条内横滑；
   预订栏手机底部固定而桌面在右栏；长标题两行省略不撑破；评论网格列数随宽度变化（1/2/≥3）；
   页脚折行不溢出。
2. **设备裁剪**：按 `Sec-CH-UA-Mobile` 选字段集（移动 11 键紧凑集，桌面 17 键全量，缺头保守走全量），
   `Vary` 与 `ETag` 含提示维度，同 URL 两头响应字节比 ≥ 2.0。
3. **图片变体**：`srcset` 三档、`Accept` 内容协商 avif/webp/jpg、首屏不直出原图、缺变体回退原图、
   带宽高属性防跳动、非首图懒加载。
4. **触控与降级**：交互目标 ≥ 44×44、相邻间距 ≥ 8、日期与人数选择器可点、视口不禁用缩放且底栏不遮内容；
   `Save-Data: on` 时首屏不出自动播放视频、图片只取 320 档、不下发价格日历脚本，关闭后恢复。
5. **服务端渲染与水合**：首屏 HTML 直出标题、价格与可订日期；深链刷新 200 且回显参数；水合无失配警告；
   两端时区与币种格式一致；桌面旧下单流程、错误态与 404 回归不破。

`main` 是「初始工程 + 32 例判分器」：基线 **10 红 22 绿**。参考解在 `solution-ref`（32/32），
另一套机制不同的正确实现在 `alt-ref`（32/32），三个典型规避样本在 `evade-1/2/3`（均被对应断言拦下）。

## 2. 仓库结构与分支

```
TASK.md                        本文件（要求、契约、32 例说明、AC 映射、偏差）
README.md                      交付物索引、分支判分账与快速跑通
SOURCES.md                     来源与授权、依赖许可证
EVIDENCE.md                    验收标准 ↔ 实测证据对照
SELF-CHECK.md                  交付前自查记录
trajectory.md                  构建轨迹（3 轮）
staykit/                       Next.js 15 App Router + TS 5.7 + React 19 + pg 8 + sharp（初始 30 源文件，参考解 38）
  app/page.tsx                 首页：24 家民宿卡片
  app/listings/[id]/page.tsx   详情页（初始是客户端外壳；参考解改服务端直出）
  app/bookings/[id]/page.tsx   下单确认页
  app/api/listings/route.ts    列表接口
  app/api/listings/[id]/route.ts  详情载荷接口（Vary / ETag / 字段裁剪）
  app/api/bookings/route.ts    下单接口（201 / 422 校验）
  app/api/bookings/[id]/route.ts  订单详情
  app/api/health/route.ts      健康检查 {"ok":true,"service":"staykit"}
  app/img/[id]/[name]/[width]/route.ts  图片变体路由
  components/                  Gallery / PriceCalendar / ReviewsGrid / BookingBar(初始) / 参考解新增若干
  lib/{db,format,pricing,device,listings,bookings}.ts  初始库
  scripts/migrate.js           建 8 张表（幂等）
  scripts/seed.mjs             固定 SEED=20261227 灌 3 城市 / 24 民宿 / 96 房型 / 720 晚房价 / 200 评论
  scripts/build-images.mjs     生成 24×5 张原图 + 三档宽 × 三格式变体 1080 个（连同原图共 1200 个文件）
  public/tour.mp4              2 秒 640×360 合成视频（ffmpeg gradients，48 KB）
verifier/                      8 文件 32 例：run.sh + harness.ts + global-setup.mts + 5 个测试文件
solution/fix.patch             main → solution-ref 参考解补丁（git diff main solution-ref）
alt/fix.patch                  main → alt-ref 第二正确实现补丁（git diff main alt-ref）
evidence/runs/                 六分支正式判分原始输出 1..6
evidence/evasion/              evade-{1,2,3}.patch（基于 solution-ref）
evidence/clone/                全新空目录克隆复验：npm ci / 基线 / 打补丁 / 汇总
evidence/tools/collect.mjs     契约快照、变体哈希、三宽截图采集脚本
evidence/screenshots/          两实现 × 三宽整页截图（逐字节一致）
evidence/{contract,variants,layout,screenshot}_*  快照与比对结果
evidence/seed.json / images_build.json / versions.txt
```

分支：

| 分支 | 含义 | 判分 |
| --- | --- | --- |
| `main` | 初始工程 + verifier | 10 failed / 22 passed |
| `solution-ref` | 参考解（容器查询列数 + 预生成变体读盘 + 服务端直出） | 32/32 |
| `alt-ref` | 第二正确实现（媒体查询列数 + 按需生成变体并缓存） | 32/32 |
| `evade-1` | 固定 1280 宽度 + `transform: scale()` 整体缩小 | 8 failed / 24 passed |
| `evade-2` | 图片只改样式宽度、地址仍是原图、无 srcset | 4 failed / 28 passed |
| `evade-3` | 详情页客户端挂载后 `useEffect` 取数再渲染 | 10 failed / 22 passed |

## 3. 数据与接口契约

### 3.1 数据（`scripts/migrate.js` + `scripts/seed.mjs`）

8 张表：`cities`(3)、`listings`(24)、`room_types`(96)、`prices`(720)、`amenities`(20)、
`listing_amenities`(365)、`reviews`(200)、`bookings`。种子固定 `SEED=20261227`（mulberry32）：

- 城市：1 湖州 / 2 杭州 / 3 大理；24 家民宿，1 号长名「莫干山竹海深处·全景落地窗亲子复式民宿（含双早·私汤·可加床）」，
  描述 19 段约 885 字，13 项设施，18 条点评；
- 房价锚点 `2027-01-01` 起 30 晚（`prices` 按 `listing_id, room_type_id, date`），
  基础价 `42000 + ((id-1)%8)*4000` 分，周末 ×1.25，约 8% 夜晚订满；1 号房源 `2027-01-15/16` 强制不可订；
- 下单校验：`check_in < check_out`、区间内每晚 `available=1`、`guests ≤ max_guests`（1 号房型最大 6 人）；
- 迁移脚本幂等（`CREATE TABLE IF NOT EXISTS`），输出 `{"ok":true,"tables":8}`。

### 3.2 接口

| 方法 路径 | 说明 |
| --- | --- |
| `GET /api/health` | `{"ok":true,"service":"staykit"}` |
| `GET /api/listings` | `{items:[{id,name,city,summary,cover,rating,price_from_cents,available:{from,to,nights}}]}` |
| `GET /api/listings/:id` | 见 3.3；不存在 → 404 `{"error":"not_found"}` |
| `POST /api/bookings` | 体 `{listing_id,check_in,check_out,guests}`；成功 201 `{id,code,listing_id,check_in,check_out,nights,guests,total_cents,status}`；校验失败 422 `{error:"validation_failed",fields:[{field,message}]}`（`check_out` 早于 `check_in`、超人数、含不可订夜分别落在 `check_out`/`guests`/`check_in`）；房源不存在 404 `{"error":"not_found"}` |
| `GET /api/bookings/:id` | 订单全字段 `{id,code,listing_id,listing_name,city,check_in,check_out,nights,guests,total_cents,status,created_at}`；不存在 404 `{"error":"not_found"}` |
| `GET /img/:id/:name/:width` | `name ∈ {hero,gallery-1..4}`，`width ∈ {320,640,1280}`；按 `Accept` 返回 avif/webp/jpg；非三档宽度或变体缺失回退原图 `image/jpeg`；非法 id/name 404 |

### 3.3 详情载荷字段集

紧凑集 11 键（移动提示头与 `Save-Data` 场景只下发这 11 键）：

```
id, name, city, summary, cover(/img/<id>/hero/640), rating, price_from_cents,
available{from,to,nights}, amenities_summary(≤5), cleaning_fee_cents, max_guests
```

桌面（或**缺** `Sec-CH-UA-Mobile` 提示头时保守默认）在紧凑集之上追加 6 个重字段，共 17 键：

```
long_description, amenities[{code,name}], price_curve[{date,price_cents,available}],
house_rules[], host{name,since,response_rate}, reviews[≤3 条]
```

`Sec-CH-UA-Mobile` 只认 `?1`（移动）/ `?0`（桌面），**不拿 UA 兜底**；响应头必须
`Vary: Sec-CH-UA-Mobile, Save-Data, Accept`（含这三项即可，Next 自己追加的 `rsc` 等键不影响），
`ETag` 对同提示头稳定、移动与桌面不同，`Cache-Control: private, max-age=30`。

### 3.4 图片变体

- 原图：`staykit/public/media/originals/<id>/<name>.jpg`（hero 1800×1200 高熵噪声+渐变 q96，
  1 号房源 1,771,213 B；gallery 1200×800 渐变几何+中文文字 q86）。
- 变体：`staykit/public/media/variants/<id>/<name>-<width>.<ext>`，由 `scripts/build-images.mjs` 预生成，
  编码链固定为 `resize({width}) → jpeg(q78) → webp(q72)/avif(q45,effort1)`，逐字节可复现。
- 页面图集：hero `fetchPriority="high"` 且不 lazy，其余 `loading="lazy"`；全部带 `width`/`height`
  （hero 1280×853、gallery 1280×853）且渲染比例与自然比例误差 < 0.02；`Save-Data` 时 `src` 与 `srcset`
  只保留 320 档。

### 3.5 `Save-Data: on` 降级

首屏不出 `autoplay` 视频（`data-testid="hero-video"` 不渲染）、图片只取 320 档、不渲染价格日历
（HTML 无 `data-testid="price-calendar"`，所有 `<script src>` 拉回的脚本文本不含 `pk-price-calendar`）。
关闭 `Save-Data` 后视频、日历与三档 srcset 全部恢复。

### 3.6 判分依赖的 DOM 锚点与 class

判分器用 Playwright 实测布局与交互，依赖下列 `data-testid` 与 class（初始工程大多已具备，改造时必须保留或补齐；内部结构与样式可自行调整）：

| 锚点 | 用途 | 判分断言 |
| --- | --- | --- |
| `.page` | 页面根容器 | `offsetWidth ≤ 视口宽+1`、右边界不越界（b1） |
| `<h1 data-testid="listing-title">` | 详情页标题，文本为房源名 | 服务端直出 `<h1 …>房源名`（s1）；文本 >20 字、不溢出父容器、高度 ≤2 行（b4） |
| `[data-testid="date-strip"]` 及其内 `button[data-testid="date-<YYYY-MM-DD>"]` | 日期条与日期按钮 | 手机条内横滑、不溢出父容器、滚动不带动整页（b2）；相邻日期按钮间距 ≥8（t2）；`date-2027-01-05`/`date-2027-01-07` 可点且 ≥44×44，先点 05 再点 07 后预订栏显示两日期与「2 晚」（t3） |
| `[data-testid="guest-plus"]`、`guest-count`（`guest-minus` 保留） | 人数步进 | 手机 ≥44×44（t1、t3）；点 `guest-plus` 后 `guest-count` 数值 +1（t3） |
| `[data-testid="booking-bar"]`，内含 `bar-checkin`/`bar-checkout`/`bar-nights`/`bar-guests`/`bar-total` 与 `reserve-btn` | 预订栏 | 手机 `position:fixed` 贴底铺满，桌面非 fixed 且 x≥900（b3）；深链回显 3 晚 / 2 位 / oracle 总价（s2、s4）；`reserve-btn` 可点（r1）或禁用（r2） |
| `[data-testid="date-error"]` | 非法日期区间提示 | 非法日期参数下出现且文本非空、`reserve-btn` disabled（r2） |
| `[data-testid="reviews-grid"]` 与子项 `.review-card` | 评论网格 | 卡片 ≥6；列数 phone=1 / tablet=2 / desktop≥3（b5） |
| `[data-testid="gallery"]` 内 5 张 `<img>`：首图 `hero-image`（`src` 含 `hero`），其余 4 张 `src` 含 `gallery-` | 图集 | 三档 srcset、非首图 lazy、width/height 比例、`Save-Data` 只留 320 档（i1、i3、i5、i6、d2、d4） |
| `[data-testid="hero-video"]` | 首屏视频 | 非省流渲染且 `autoplay`；省流时页面无 autoplay 的 `<video>`（d1、d4） |
| `[data-testid="price-calendar"]` | 价格日历 | 非省流渲染；省流时 HTML 与 DOM 均无该节点（d3、d4） |
| `[data-testid="footer"]` | 页脚 | 不横向溢出、子项不越界（b6）；手机滚到底时底边 ≤ 预订栏顶边（t4） |
| `.stepper-btn`、`.topbar a` | 步进按钮、顶栏链接 | 相邻可点区间距 ≥8（t2）；可见交互目标 ≥44×44（t1） |
| `meta[name="viewport"]` | 视口声明 | 含 `width=device-width`，不含 `user-scalable=no`/`maximum-scale=1`（t4） |
| 确认页 `booking-code`/`booking-listing`/`booking-checkin`/`booking-checkout`/`booking-nights`/`booking-guests`/`booking-total` | `/bookings/[id]` | 与库中订单一致，且原始 HTML 直出订单号与总价（r1） |

手机页（360×800）上所有可见的 `button`、`a[href]`、`[role="button"]`、`input`、`select`、`textarea` 都按 ≥44×44 检查（t1），不仅是上表列出的几个。

## 4. 32 例判分器（`verifier/`）

运行：`bash verifier/run.sh`（= `npm ci --no-audit --no-fund` → `NEXT_TELEMETRY_DISABLED=1 npm run build` → `npx vitest run --config vitest.config.ts --reporter=verbose`）。
`verifier/global-setup.mts` 会：检查 8206 端口占用 → `DROP DATABASE IF EXISTS staykit WITH (FORCE)` 后重建库 →
`node scripts/migrate.js` → `node scripts/seed.mjs` → `node scripts/build-images.mjs` → 检查
`staykit/.next/BUILD_ID` → `npm start -- --port 8206`（`STAYKIT_PORT` 可覆盖端口）→ 轮询 `/api/health`；
每个测试文件的 `beforeAll` 再 `DROP SCHEMA public CASCADE` → migrate → seed 重灌一次。
5 个测试文件按文件串行（`fileParallelism: false`），`harness.ts` 的 HTTP 客户端逐请求 `connection: close`。
三宽视口（`harness.ts` 的 `VIEWPORTS`）：phone 360×800、tablet 768×1024、desktop 1440×900；
≤640 的视口用移动 UA 且 `isMobile/hasTouch=true`，其余用桌面 UA；`Sec-CH-UA-Mobile: ?1/?0` 在 API 断言里经
`harness.http` 显式注入，`Save-Data: on` 降级用例经浏览器上下文 `extraHTTPHeaders` 注入。
`openDetail` 以 `domcontentloaded` 打开页面并等待 `[data-testid="reserve-btn"]`（20 s）。
§3 是完整契约（参考解与第二实现都满足）；本节表格列出的是 verifier 实际断言。个别展示性细节（如 hero 的
`fetchPriority="high"`）写在契约里但未单独设断言，不影响判分。

| 组 | 文件 | 例 | 断言要点 |
| --- | --- | --- | --- |
| 断点布局 | `breakpoints.test.ts` | b1–b6 | b1 三宽 `documentElement/body.scrollWidth ≤ innerWidth+1`，且页面根节点 `offsetWidth ≤ innerWidth+1`、右边界 ≤ 视口（识别固定宽度+缩放的绕法）；b2 手机日期条 `scrollWidth > clientWidth+20`、不溢出父容器、条内 `scrollLeft` 可滚且 `window.scrollX===0`；b3 手机 `.booking-bar` `position:fixed` 贴底铺满、桌面 `static` 且在右栏（x≥900）；b4 长标题 >20 字、右不溢父、高度 ≤2 行；b5 评论网格列数 phone=1 / tablet=2 / desktop≥3，卡片数 ≥6；b6 页脚 `scrollWidth ≤ clientWidth` 且子项不越界 |
| 设备裁剪 | `device.test.ts` | h1–h6 | h1 移动载荷恰 11 键、无 `long_description`、`amenities` 缺省或 ≤5、有 `amenities_summary`；h2 桌面 `long_description` 长度=库、`amenities` 数=库、`price_curve` 30 晚、`house_rules`≥5、`host.name`=库、`reviews` 3 条；h3 无提示头按桌面全量；h4 `Vary` 含 `sec-ch-ua-mobile`、`save-data`、`accept` 三项且 `Cache-Control` 含 `private` 与 `max-age=30`，ETag 存在、移动≠桌面、同提示稳定；h5 桌面/移动字节比 ≥2.0；h6 桌面载荷恰 17 键、移动不含 `long_description`/`house_rules`/`host`/`reviews`，字段值与 oracle 逐项比对 |
| 图片变体 | `images.test.ts` | i1–i6 | i1 画廊图 `srcset` 含 `/320 320w` `/640 640w` `/1280 1280w`；i2 `/img/1/gallery-1/640` 按 Accept 返回 avif（`image/avif`，sharp 识别为 heif、宽 640）、webp、jpeg，avif 字节 >300 且 < jpg；i3 HTML 不含 `/media/originals/`，hero 的 src/srcset/currentSrc 非原图，`naturalWidth ≤1280`；i4 `/img/1/hero/2000` 200 `image/jpeg` 且字节=原图文件；i5 全部画廊图有 width/height 属性、比例与自然比例误差 <0.02、渲染比例误差 <0.03；i6 hero 非 lazy、gallery 全 lazy |
| 触控 | `touch-degrade.test.ts` | t1–t4 | t1 手机页所有可见 `button/a[href]/[role=button]/input/select/textarea` ≥44×44；t2 date-strip/stepper/nav 相邻目标间距 ≥8；t3 `guest-plus` 与 `date-2027-01-05` ≥44，点加人 `guest-count` +1，点 `date-2027-01-05`→`date-2027-01-07` 后 booking-bar 含两日期与「2 晚」；t4 viewport meta 含 `width=device-width`、不含 `user-scalable=no`/`maximum-scale=1`，滚到底 footer 底边 ≤ booking-bar 顶边 |
| 降级 | `touch-degrade.test.ts` | d1–d4 | d1 `Save-Data: on` 无 `autoplay` video；d2 所有 gallery `src` 以 `/320` 结尾、`srcset` 仅 `/320 320w`、`currentSrc` 为 /320；d3 `Save-Data`+移动下 HTML 无 `price-calendar` 与 `price_curve`，全部 `<script src>` 内容不含 `pk-price-calendar`，浏览器无 `[data-testid="price-calendar"]`；d4 关闭 `Save-Data` 后 hero-video 自动播放、price-calendar 存在、画廊 srcset 三档 |
| 服务端渲染与水合 | `ssr-regression.test.ts` | s1–s4 | s1 原始 HTML 含房源名、`¥\d`、可订起止日期，且 `<h1 ...>名称` 是服务端直出；s2 深链 `?check_in=2027-01-05&check_out=2027-01-08&guests=2` 回显 3 晚/2 位/总价=oracle；s3 console error/warning 与 pageerror 无水合或 React 失配告警；s4 `America/Los_Angeles` 与 `Asia/Tokyo` 时区下总价与日期一致 |
| 回归 | `ssr-regression.test.ts` | r1–r2 | r1 桌面下单流程：reserve-btn 可点 → 跳 `/bookings/<id>` → 页面 `booking-code/listing/checkin/checkout/nights/guests/total` 与库一致 → `GET /bookings/<id>` 原始 HTML 直出订单号与总价；r2 `/listings/999999` 404 文案、`/api/listings/999999` 404 `{"error":"not_found"}`、`POST /api/bookings` 三类校验失败均 422 `validation_failed`——退房早于入住→`fields` 含 `check_out`、超人数（`guests=7` > 上限 6）→含 `guests`、含不可订夜（`2027-01-15` 起）→含 `check_in`；页面带非法日期参数出现 `date-error` 且 reserve-btn disabled；`/no-such-page` 404 |

oracle 全部从数据库独立推出（`harness.ts` 的 `listingRow/amenityCount/reviewCount/priceCurve/
availableRange/expectedTotal/formatCny/bookingRow`），不读实现里的函数。

## 5. 参考解五步（`solution-ref`）

1. **布局**：`.page{width:100%;max-width:1280px}`，`.layout` 用 `grid-template-columns: minmax(0,1fr) 360px`
   并在 ≤900px 塌成单列；`.card{container-type:inline-size}` + `@container (min-width:600px/760px)` 让评论网格
   按卡片宽度取 2/3 列；`.title` 两行 line-clamp；`.gallery` 两列、≤640px 单列；`.date-strip{overflow-x:auto}`；
   所有交互目标 `min-height:44px;min-width:44px`；≤640px 预订栏 `position:fixed` 底部、`body` 加 96px 底部留白。
2. **设备裁剪**：新增 `lib/headers.ts`（`deviceHints()` 从 `next/headers` 读提示头）、`lib/payload.ts`
   （`compactPayload` 11 键、`shapeListingPayload` 按 `hints.mobile` 决定是否追加 6 键）、`lib/queries.ts`
   （把 DB 读取集中到 `loadListingSource/loadListingRow/loadAmenities/loadPriceCurve/loadReviews/loadMaxGuests/loadBooking`）；
   `lib/device.ts` 的 `readHints` 只认 `Sec-CH-UA-Mobile`；`/api/listings/[id]` 用它们生成载荷与 `Vary`/`ETag`。
3. **图片变体**：`lib/media.ts`（`ALLOWED_WIDTHS`、`pickFormat`、`readVariant` 读预生成文件、`readOriginal`、
   `srcSet`）；`components/Gallery.tsx` 首图 `/img/<id>/hero/1280` + 三档 `srcset` + `fetchPriority="high"`，
   其余 `/640` + `loading="lazy"`，`Save-Data` 时只留 320 档；`app/img/...` 路由改用 `lib/media.ts`，
   缺变体或非三档宽度回退原图。
4. **触控与降级**：新增 `components/SiteHeader.tsx`、`SiteFooter.tsx`、`VideoHero.tsx`、`DateStrip.tsx`、
   `GuestStepper.tsx`、`BookingPanel.tsx`；`PriceCalendar.tsx` 从客户端组件改为服务端组件（脚本里不再有
   `pk-price-calendar`）；`app/listings/[id]/page.tsx` 在 `Save-Data` 时不渲染 `VideoHero` 与 `PriceCalendar`。
5. **服务端直出**：`app/listings/[id]/page.tsx` 改服务端组件（`dynamic="force-dynamic"`），直接读库 +
   `shapeListingPayload` 后整页渲染，删除 `DetailClient.tsx`；`app/bookings/[id]/page.tsx` 同样直出订单，
   删除 `BookingClient.tsx`；新增 `app/listings/[id]/not-found.tsx`；`lib/bookings.ts` 的 `createBooking`
   补 422 校验（日期先后、可订库存、人数上限）。

## 6. 第二正确实现（`alt-ref`）与三类规避（`evade-1/2/3`）

- **alt-ref**：布局列数不用容器查询，改在 `globals.css` 用视口媒体查询（`min-width:641px` → 2 列、
  `min-width:1200px` → 3 列）；图片变体不读预生成文件，`lib/media.ts` 按需从原图用 sharp 现算并放进
  进程内 `Map` 缓存，编码链与 `scripts/build-images.mjs` 完全一致，因此字节与预生成文件逐字节相同。
  其余（服务端直出、设备裁剪、44px、Save-Data）与参考解同构。同跑 32 例全过。
- **evade-1**：`.page` 固定 1280 宽，再用 `transform: scale(0.6 / 0.28125)` 在窄屏“看起来”适配。
  `scrollWidth` 因缩放后的可视盒恰好等于视口而通过，但 b1 的 `offsetWidth ≤ innerWidth+1` 断言拦下
  （`phone 布局宽度 offsetWidth=1280 超出视口 360`），另因整体缩小导致 44px 目标全部缩水，t1–t4 与 b2/b3/b5 同红。
- **evade-2**：图集只把图片 CSS 宽度设 100%，`src` 仍指 `/media/originals/...` 且不给 `srcset`。
  i1（缺 srcset）、i3（HTML 出现原图路径）、d2/d4（省流档位失效）拦下。
- **evade-3**：详情页改成客户端 `useEffect` 拉 `/api/listings/:id` 后再渲染。s1（首屏 HTML 缺标题）、
  r2（未知房源 200 非 404）、d1/d3（省流无法在服务端判断）拦下；手机上下文里客户端 fetch 又拿不到
  设备提示头，只拿到紧凑集，b2/b5/t1/t2/t3 连带失败。

## 7. 验收标准映射

| 投标 AC | 落点 |
| --- | --- |
| AC1 题包：TASK.md、trajectory.md（3 轮）、staykit、solution/fix.patch、verifier 8 文件 32 例 | 本文件、`trajectory.md`、`staykit/`、`solution/fix.patch`、`verifier/`（`run.sh`+`harness.ts`+`global-setup.mts`+5 个测试文件 = 8 文件，32 个 `test(`） |
| AC2 独立启动：npm ci / build / migrate / seed / `npm start -- --port 8206`，Node 22.23.4、PG 17.6(5433)、三宽视口 | `evidence/versions.txt`、`verifier/run.sh`、`verifier/global-setup.mts`、`verifier/harness.ts` 的 `VIEWPORTS`（360×800 / 768×1024 / 1440×900） |
| AC3 verifier 七组 32 例 | 第 4 节表与 `verifier/` 源码 |
| AC4 拦住三类规避 + 第二正确实现同跑 32 例全过 | 第 6 节；`evidence/runs/4..6`；`evidence/runs/3_alt_ref.txt` |
| AC5 来源授权 | `SOURCES.md` |

## 8. 与投标文字的偏差（如实申报）

1. **AC4 的 evade-1 拦截例**：投标写「用固定宽度再整体缩放绕横滚（scrollWidth 例失败）」。实测
   `transform: scale()` 会让 `scrollWidth` 恰好等于视口，单纯 scrollWidth 断言拦不住；因此 b1 在原有
   scrollWidth 断言之外补了「页面根节点 `offsetWidth ≤ innerWidth+1` 且右边界不越界」两条，evade-1 由 b1
   拦下（报错原文见 `evidence/runs/4_evade_1.txt:53-58`）。另外 t1–t4、b2/b3/b5 也因整体缩小而红。
2. **源文件口径**：投标写「初始 30 源文件、参考解 38 源文件」，口径为 `staykit/` 下
   `*.ts|*.tsx|*.js|*.mjs|*.css` 加 `package.json`（不含 `tsconfig.json`、`next-env.d.ts`、`public/tour.mp4`）：
   实测 main 30、solution-ref 38（全量受版本控制文件 32 / 40）。`git ls-tree` 可复核。
3. **evade-3 的红色集合**：投标只点名「首屏 HTML 例失败」，实测 10 例红（s1、r2、d1–d3、b2、b5、t1–t3），
   原因见第 6 节末条；结论不变——规避被拦下。
4. **时区一致性（s4）**：断言的是 `America/Los_Angeles` 与 `Asia/Tokyo` 两个时区下页面总价与日期一致，
   币种格式由 `lib/format.ts` 的 `formatCny` 统一（`¥` + 千分位，整元无小数），不涉多币种。
5. **初始工程状态**：投标文案把现有站点描述成「只按 1280 固定排版、所有设备同一份载荷、主图原图直出、
   Save-Data 不降级」。实际 `main` 是**半适配起点**：已有响应式预订栏/日期条、`Vary`/ETag/`Cache-Control`、
   画廊三档 `srcset` 与 `Accept` 协商、Save-Data 关视频与降图；缺口是 §1 列的六类 10 个红例（移动载荷
   13 键而非 17 键全量）。基线红例分组与投标一致（断点 2/6、裁剪 1/6、图片 1/6、触控 2/4、降级 1/4、
   服务端 1/4、回归 2/2，共 10 红），只是起点比投标文案描述得更靠后。
