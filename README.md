【单号 19135 · staykit 民宿预订详情门户跨端适配（Next.js 15 App Router · 32 例 verifier）】delivering / 2026-12-28

一道「跨端适配 + 设备裁剪 + 图片变体 + 服务端直出」题：初始工程按 1280 固定宽度排版，手机/平板横滚、
所有设备下发同一份 6221 B 全量载荷、首图直出 1.77 MB 原图、按钮 28 像素、详情页客户端取数后才有内容。
考生把 `main` 改到三断点可预订不横滚、按 `Sec-CH-UA-Mobile` 裁剪响应体、图片三宽三格式按需取、
触控目标 ≥44px、`Save-Data` 自动降级、首屏服务端直出且水合干净，使 `verifier/` 七组 32 例全绿。
参考解、第二套机制不同的正确实现、三类规避样本齐全；两实现三宽截图逐字节一致、18 个图片变体哈希一致。

## 目录结构

```
TASK.md                         题面：背景、契约、32 例说明、参考解五步、AC 映射、偏差
README.md                       本文件：交付物索引、分支判分账、快速跑通
SOURCES.md                      来源与授权、依赖许可证
EVIDENCE.md                     验收标准 ↔ 实测证据对照（命令、期望、输出、行号）
SELF-CHECK.md                   交付前自查记录
trajectory.md                   构建轨迹（3 轮：复现六项 / 断点与裁剪 / 图片与水合回归）
staykit/                        Next.js 15.5.31 + TS 5.7.2 + React 19 + pg 8.13.1 + sharp 0.33.5
  app/…                         首页、详情页、确认页、5 个 API 路由、图片变体路由
  components/…                  Gallery / PriceCalendar / ReviewsGrid /（初始）BookingBar
  lib/…                         db / format / pricing / device / listings / bookings（初始）
  scripts/migrate.js            8 张表，幂等，输出 {"ok":true,"tables":8}
  scripts/seed.mjs              SEED=20261227：3 城市 24 民宿 96 房型 720 晚房价 200 评论
  scripts/build-images.mjs      24×5 张原图 + 1080 个变体（320/640/1280 × jpg/webp/avif，连同原图共 1200 个文件）
  public/tour.mp4               2 秒合成视频（ffmpeg gradients）
verifier/                       8 文件 32 例：run.sh + harness.ts + global-setup.mts + 5 个测试文件
solution/fix.patch              main → solution-ref 参考解补丁
alt/fix.patch                   main → alt-ref 第二正确实现补丁
evidence/runs/                  六分支正式判分原始输出 1..6（已去 ANSI 色码）
evidence/evasion/               evade-{1,2,3}.patch（基于 solution-ref）
evidence/clone/                 全新空目录克隆复验：npm ci / 基线 / 打补丁 / 汇总
evidence/tools/collect.mjs      契约快照 + 变体哈希 + 三宽截图采集脚本
evidence/screenshots/           solution/alt × phone/tablet/desktop 整页截图（两实现逐字节一致）
evidence/contract_*.json        /api/listings/1 移动/桌面载荷快照（solution 与 alt）
evidence/contract_compare.txt   契约逐键比对 + 字节比 13.583
evidence/variants_*.json        18 个变体响应哈希（alt 另存预生成文件哈希）
evidence/variant_hash_compare.txt  预生成读盘 vs 按需生成：18/18 SAME
evidence/layout_*.json / layout_compare.txt  三宽实测 scrollWidth / offsetWidth / 列数 / 预订栏
evidence/screenshot_hashes.txt  6 张截图 sha256（solution 与 alt 同哈希）
evidence/seed.json / images_build.json / versions.txt
```

## 分支与判分账

| 分支 | 内容 | 结果 | 原始输出 |
| --- | --- | --- | --- |
| `main` | 初始工程 + verifier | 10 failed / 22 passed | `evidence/runs/1_baseline_main.txt` |
| `solution-ref` | 参考解（容器查询列数 + 预生成变体读盘） | 32 passed (32) | `evidence/runs/2_solution_ref.txt` |
| `alt-ref` | 第二正确实现（媒体查询列数 + 按需生成变体缓存） | 32 passed (32) | `evidence/runs/3_alt_ref.txt` |
| `evade-1` | 固定 1280 宽 + transform 整体缩放 | 8 failed / 24 passed（b1 b2 b3 b5 t1 t2 t3 t4） | `evidence/runs/4_evade_1.txt` |
| `evade-2` | 图片只改样式宽度、地址仍原图、无 srcset | 4 failed / 28 passed（i1 i3 d2 d4） | `evidence/runs/5_evade_2.txt` |
| `evade-3` | 详情页客户端挂载后取数再渲染 | 10 failed / 22 passed（s1 r2 d1 d2 d3 b2 b5 t1 t2 t3） | `evidence/runs/6_evade_3.txt` |

基线 10 红按组：断点 2/6（b1、b5）、裁剪 1/6（h1）、图片 1/6（i3）、触控 2/4（t1、t3）、
降级 1/4（d3）、服务端 1/4（s1）、回归 2/2（r1、r2）。

## 快速跑通

```bash
# 前置：Node 22.23.4、PostgreSQL 17.6 监听 127.0.0.1:5433（postgres/clawhunt123），
#       Playwright Chromium：npx -y playwright@1.49.1 install chromium
npm ci
bash verifier/run.sh                       # 在 main 上：10 failed / 22 passed
git apply solution/fix.patch
bash verifier/run.sh                       # 32 passed (32)
```

`verifier/global-setup.mts` 会自己重建 `staykit` 库、跑 migrate/seed/build-images、起 `next start -p 8206`
（先检查端口占用），跑完 teardown 关服务与连接池。数据库地址可用 `STAYKIT_DB_URL` 覆盖，端口可用
`STAYKIT_PORT` 覆盖（默认 8206，与 `harness.ts` 的默认值一致）。

## 交付物清单（12 项）

1. `TASK.md`；2. `trajectory.md`（3 轮）；3. `staykit/` 初始 30 源文件；4. 参考解 38 源文件；
5. `scripts/migrate.js` 与 `scripts/build-images.mjs`（迁移与变体生成脚本）；
6. `solution/fix.patch`；7. `verifier/` 8 文件 32 例；8. `verifier/run.sh`；
9. `SOURCES.md`；10. `EVIDENCE.md`；11. `MANIFEST.sha256`；12. `alt/fix.patch` + `evidence/` 全套实测。
