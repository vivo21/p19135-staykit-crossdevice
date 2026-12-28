# EVIDENCE.md — 验收标准 ↔ 实测证据对照

> 所有数字都来自本仓库 `evidence/` 下的原始输出或可复现命令；行号指向证据文件内的位置。
> 判分环境：Node v22.23.4、PostgreSQL 17.6（127.0.0.1:5433）、Chromium 1148、sharp 0.33.5 / libvips 8.15.3
> （`evidence/versions.txt`）。

## 1. AC1 题包与结构

| 项 | 证据 |
| --- | --- |
| TASK.md / trajectory.md（3 轮）/ SOURCES.md / README.md / EVIDENCE.md / SELF-CHECK.md | 本仓库根目录；`trajectory.md` 分第 1 轮（复现六项）、第 2 轮（断点与裁剪）、第 3 轮（图片/触控/水合与规避） |
| staykit 初始 30 源文件 / 参考解 38 源文件 | 口径 `staykit/` 下 `*.ts|*.tsx|*.js|*.mjs|*.css` + `package.json`：`git ls-tree -r --name-only main staykit` 29+1、`solution-ref` 37+1（全量受控文件 32 / 40） |
| verifier 8 文件 32 例 | `verifier/`：`run.sh`、`harness.ts`、`global-setup.mts`、`breakpoints.test.ts`(6)、`device.test.ts`(6)、`images.test.ts`(6)、`touch-degrade.test.ts`(8)、`ssr-regression.test.ts`(6) = 8 文件 32 个 `test(` |
| solution/fix.patch、alt/fix.patch、evidence/evasion/evade-{1,2,3}.patch | 五个补丁分别由 `git diff main solution-ref` / `main alt-ref` / `solution-ref evade-N` 加 `-- . ':(exclude)MANIFEST.sha256'` 生成；在全新克隆内 `git apply --check` 全部通过（见 §6） |

## 2. AC2 独立启动

命令（全新空目录克隆 `D:/ClawHunt/var/audit19135/clone/main`，`git clone -b main` @ `543d966`）：

```
npm ci --no-audit --no-fund              -> exit 0，102 packages（evidence/clone/npm_ci.txt）
npm run build                            -> exit 0
npx vitest run --config vitest.config.ts -> 10 failed | 22 passed (evidence/clone/baseline_main.txt:337)
git apply solution/fix.patch             -> exit 0
npm run build                            -> exit 0
npx vitest run --config vitest.config.ts -> 32 passed (32) (evidence/clone/solution_patch.txt:44)
```

`verifier/run.sh` 的步骤：`npm ci` → `NEXT_TELEMETRY_DISABLED=1 npm run build` → `npx vitest run --config vitest.config.ts --reporter=verbose`。
`verifier/global-setup.mts` 实测输出（`evidence/runs/2_solution_ref.txt:5-9`）：

```
[global-setup] staykit 库已重建
[global-setup] migrate ok: {"ok":true,"tables":8}
[global-setup] seed ok: {"seed":20261227,"cities":3,"listings":24,"room_types":96,"prices":720,"reviews":200,"listing_amenities":365,"sold_out_nights":56,"reviews_listing_1":18,"listing1_first_prices":[56900,57000,46800]}
[global-setup] build-images ok: {"seed":20261227,"listings":24,"images_per_listing":5,"widths":[320,640,1280],"files_written":0,"files_skipped":1200,"hero_original_bytes":1771213,"ms":142}
[global-setup] staykit 已就绪 http://127.0.0.1:8206
```

首次生成图片的实测（全新克隆内首次运行 `evidence/clone/baseline_main.txt:8`）：
`files_written:1200, files_skipped:0, ms:35373`、`hero_original_bytes:1771213`——1200 = 120 张原图（24×5）
+ 1080 个变体（120×3 档宽×3 格式）；生成后重跑为跳过态（`evidence/images_build.json`：
`files_written:0, files_skipped:1200, ms:83`，说明已有 1200 个文件且逐字节可复现）。
`evidence/seed.json` 与上面 seed 行一致。三宽视口定义在 `verifier/harness.ts` 的 `VIEWPORTS`：
360×800（phone，移动 UA + isMobile/hasTouch）、768×1024（tablet，桌面 UA）、1440×900（desktop，桌面 UA）；
`Sec-CH-UA-Mobile: ?1/?0` 在 API 断言里经 `harness.http` 显式注入，`Save-Data: on` 降级用例经浏览器上下文
`extraHTTPHeaders` 注入。

## 3. AC3 七组 32 例（main 基线 10 红 22 绿 → 参考解 32/32）

基线原始输出 `evidence/runs/1_baseline_main.txt`（汇总在第 337 行）：

| 组 | 红例 | 证据行与报错摘要 |
| --- | --- | --- |
| 断点 2/6 | b1、b5 | `:56` `tablet documentElement.scrollWidth=1288 > innerWidth=768`；`:67` b5 列数/卡片断言 |
| 裁剪 1/6 | h1 | `:80` `移动载荷应恰为 11 键，实际 13 键：…amenities,price_curve` |
| 图片 1/6 | i3 | `:98` `首图 src 仍指向原图: '/media/originals/1/hero.jpg'` |
| 触控 2/4 | t1、t3 | `:10` t1 19 个目标 <44×44（含 `StayKit` 79.8×28、`date-*` 56×28）；`:13` t3 |
| 降级 1/4 | d3 | `:18` 省流模式下仍渲染价格日历 |
| 服务端 1/4 | s1 | `:22` `首屏 HTML 缺房源标题`（HTML 只有「加载中…」） |
| 回归 2/2 | r1、r2 | `:26` 确认页 HTML 无 `BK-000001`；`:28` 未知房源 200 非 404 |

参考解（`solution-ref`，`evidence/runs/2_solution_ref.txt`）：`Tests  32 passed (32)`（第 44 行），
耗时 31.37 s，5 个测试文件全过。

参考解实测数字（`evidence/contract_solution.json`、`evidence/layout_solution.json`）：

- 移动载荷 458 B / 11 键；桌面载荷 6221 B / 17 键；比 **13.583**（h5 阈值 ≥2.0）；
- `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Sec-CH-UA-Mobile, Save-Data, Accept`；
- ETag：移动 `"cbd481f643439c7445b7fcd512e2953d95006e9d"`、桌面 `"aa8eb2e17d6dadb0e5186855d6a3ddf611402e03"`；
- 三宽实测：phone 360 `scrollWidth=360 / rootOffsetWidth=360 / 列数 1 / 预订栏 fixed 0,360×64`；
  tablet 768 `768 / 768 / 2 列 / static`；desktop 1440 `1440 / 1280 / 3 列 / static 1001,326×57`。

## 4. AC4 区分度：三类规避被拦 + 第二实现 32/32

| 分支 | 结果 | 原始输出 | 关键报错 |
| --- | --- | --- | --- |
| `evade-1` 固定 1280 + transform 缩放 | 8 failed / 24 passed | `evidence/runs/4_evade_1.txt:353` | `:53-58` b1 `phone 布局宽度 offsetWidth=1280 超出视口 360`；t1–t4、b2/b3/b5 连带红 |
| `evade-2` 只改样式宽、地址仍原图 | 4 failed / 28 passed | `evidence/runs/5_evade_2.txt:162` | `:49` i1 `画廊图缺 srcset：/media/originals/1/gallery-1.jpg`；`:68` i3 首屏 HTML 出现 `/media/originals/`；d2、d4 |
| `evade-3` 客户端副作用后才渲染 | 10 failed / 22 passed | `evidence/runs/6_evade_3.txt:214` | `:82` s1 首屏 HTML 缺房源标题；`:98` r2 `未知房源页应返回 404: expected 200`；d1–d3、b2/b5、t1–t3 |
| `alt-ref` 第二正确实现 | 32 passed (32) | `evidence/runs/3_alt_ref.txt:44` | 媒体查询列数 + 按需生成变体缓存 |

第二实现等价性证据：

- 契约：`evidence/contract_compare.txt` — mobile/desktop 载荷 `deepEqual=true`，字节 458/6221 相同；
- 变体哈希：`evidence/variant_hash_compare.txt` — 18/18 `SAME`（solution 的预生成文件哈希 = 其 HTTP 响应哈希
  = alt 按需生成响应哈希，`file==http:true`）；
- 布局：`evidence/layout_compare.txt` — 两实现三宽 `scrollWidth/rootOffsetWidth/列数/预订栏` `deepEqual=true`；
- 截图：`evidence/screenshot_hashes.txt` — solution 与 alt 的 phone/tablet/desktop 整页 PNG 逐字节同哈希
  （`6eab3788…` / `d2bc260e…` / `5b9a2f81…`），文件在 `evidence/screenshots/`。

## 5. AC5 来源授权

`SOURCES.md`：Next.js(MIT)、React(MIT)、pg(MIT)、sharp(Apache-2.0)、vitest(MIT)、playwright-core(Apache-2.0)、
TypeScript(Apache-2.0)；数据、图片、视频全部程序生成（`seed.mjs` / `build-images.mjs` / ffmpeg `gradients`），
授权覆盖训练、评测、改写与再分发。

## 6. 补丁适用性（全新克隆内复核）

```
# clone @ main 543d966
git apply --check solution/fix.patch  -> ok
git apply --check alt/fix.patch       -> ok
# clone @ solution-ref
git apply --check evidence/evasion/evade-1.patch -> ok
git apply --check evidence/evasion/evade-2.patch -> ok
git apply --check evidence/evasion/evade-3.patch -> ok
```

克隆复验汇总见 `evidence/clone/clone_summary.txt`（main 克隆内 `npm ci` → 基线 10 红 → 打补丁 → 32/32；
其余五分支全新克隆 `sha256sum -c MANIFEST.sha256` 分别 94/94、94/94、94/94、94/94、95/95 全 OK）。
克隆与补丁预检在 `543d966`（main）及其余分支对应 HEAD 上执行；随后仅回写 `evidence/clone/` 日志与文档并重算
`MANIFEST.sha256`，`staykit/`、`verifier/` 与五个补丁本身未变。

## 7. 自检（sha256 与分支口径）

每个分支的 `MANIFEST.sha256` 按该分支自有受控文件集重算（不含 `MANIFEST.sha256` 自身与 `.gitignore` 忽略项），
在各自全新克隆内 `sha256sum -c MANIFEST.sha256` 全 OK；结果记录在 `SELF-CHECK.md` 与 `evidence/clone/`。
