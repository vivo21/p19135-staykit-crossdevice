# SELF-CHECK.md — 交付前自查记录

> 对照投标 AC1–AC5 与项目交付纪律逐项自查：每条给出检查方法、实测结果与证据位置。
> 检查日期 2026-12-28，2026-12-29 复核修整并重跑，环境见 `evidence/versions.txt`。

## 1. 交付物逐项核对（AC1）

| 交付物 | 是否存在且可用 | 证据 |
| --- | --- | --- |
| TASK.md | ✓ 271 行，含实际初始状态/契约（§3.6 DOM 锚点）/32 例说明/参考解五步/AC 映射/偏差 | 根目录 |
| trajectory.md | ✓ 3 轮（复现六项 → 断点与裁剪 → 图片/触控/水合与规避） | 根目录 |
| staykit 初始 30 / 参考解 38 源文件 | ✓ 口径 `ts|tsx|js|mjs|css + package.json`：29+1 / 37+1（全量受控 32 / 40） | `git ls-tree -r --name-only main staykit` |
| migrations 与图片变体生成脚本 | ✓ `scripts/migrate.js`（8 表幂等）、`scripts/build-images.mjs`（120 张原图 + 1080 个变体 = 1200 个文件） | `evidence/seed.json`、`evidence/clone/baseline_main.txt:8`、`evidence/images_build.json` |
| solution/fix.patch | ✓ 2035 行，克隆内 `git apply` 成功 | `evidence/clone/clone_summary.txt` |
| alt/fix.patch | ✓ 2048 行，`git apply --check` 通过 | `EVIDENCE.md §6` |
| verifier 8 文件 32 例 | ✓ `run.sh`+`harness.ts`+`global-setup.mts`+5 测试文件；`grep -c "  test("` 合计 32 | `verifier/` |
| run.sh | ✓ 入口脚本，一条命令跑完 | `verifier/run.sh` |
| SOURCES.md | ✓ 依赖许可证（MIT/Apache-2.0）+ 合成数据/图片/视频说明 + 授权范围 | 根目录 |
| EVIDENCE.md | ✓ AC ↔ 实测证据（命令、期望、输出、行号） | 根目录 |
| MANIFEST.sha256 | ✓ 按各分支自有口径重算，`sha256sum -c` 全 OK | 各分支根目录 |
| evidence/ 全套 | ✓ 六份判分原始输出、契约/变体/布局/截图比对、克隆复验、采集脚本 | `evidence/` |

## 2. 判分账与投标基线一致（AC3）

| 检查 | 期望 | 实测 | 证据 |
| --- | --- | --- | --- |
| main 基线 | 断点 2/6、裁剪 1/6、图片 1/6、触控 2/4、降级 1/4、服务端 1/4、回归 2/2 失败（共 10 红） | 10 failed / 22 passed；红例 b1 b5 / h1 / i3 / t1 t3 / d3 / s1 / r1 r2 | `evidence/runs/1_baseline_main.txt:337` 与第 10–45 行 |
| solution-ref | 32 passed | 32 passed (32)，31.37 s | `evidence/runs/2_solution_ref.txt:44` |
| alt-ref | 32 passed | 32 passed (32)，31.18 s | `evidence/runs/3_alt_ref.txt:44` |
| 判分器自身会不会放水 | 规避必须红 | evade-1 8 红、evade-2 4 红、evade-3 10 红 | `evidence/runs/4..6` |
| 判分器是否会误伤正确实现 | 两套机制不同的正确实现都全绿 | solution（容器查询+预生成读盘）32/32；alt（媒体查询+按需生成缓存）32/32 | `evidence/runs/2..3` |
| 契约与断言逐条对齐（2026-12-29 复核补齐） | TASK 写到的硬要求都有断言 | h4 增验 `Vary` 含 `save-data`/`accept` 与 `Cache-Control: private, max-age=30`；h1 增验移动恰 11 键、h6 增验桌面恰 17 键；r2 增验超人数→`guests`、含不可订夜→`check_in` 两类 422 | `TASK.md §3.6/§4`、`verifier/device.test.ts`、`verifier/ssr-regression.test.ts` |

## 3. 测试是否真能拦住缺陷（反向验证）

- 在全新克隆的 `main` 上跑判分：10 红，且每组报错文本与缺陷一一对应（`scrollWidth=1288`、移动载荷 13 键、
  首图指向原图、19 个目标 <44px、首屏 HTML 无标题、确认页无订单号、未知房源 200）。
- 对参考解做定向破坏（三个 evade 分支）后分别红 8 / 4 / 10 例，说明对应断言不是摆设；
  且 evade-1 首轮暴露出「`transform: scale()` 让 `scrollWidth` 恰好等于视口」的漏洞，已补
  `offsetWidth ≤ innerWidth+1` 与右边界断言后复测通过（`TASK.md §8.1`）。
- 期望值来自数据库 oracle（`harness.ts` 独立查询推导），不调用实现代码里的 `formatCny/totalForRange`。

## 4. 匿名取回与字节一致（AC4 等价性）

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 两实现 `/api/listings/1` 载荷逐键相同 | mobile 458 B、desktop 6221 B，`deepEqual=true` | `evidence/contract_compare.txt` |
| 两实现 18 个变体哈希相同 | 18/18 SAME（预生成文件哈希 = solution HTTP 响应 = alt 按需响应） | `evidence/variant_hash_compare.txt` |
| 两实现三宽布局实测相同 | `scrollWidth/rootOffsetWidth/列数/预订栏` `deepEqual=true` | `evidence/layout_compare.txt` |
| 两实现三宽整页截图逐字节相同 | 3 组 PNG sha256 两两相同 | `evidence/screenshot_hashes.txt` |
| 种子与图片产物可复现 | `seed.json` 固定 SEED 输出；`build-images` 跳过 1200 个已存在文件（120 原图 + 1080 变体，逐字节复现） | `evidence/seed.json`、`evidence/images_build.json` |

## 5. 全新空目录克隆复验（AC2）

```
D:/ClawHunt/var/audit19135/clone/main  (git clone -b main @ 543d966)
sha256sum -c MANIFEST.sha256             86/86 OK
git apply --check solution/fix.patch     exit 0（alt/fix.patch 同为 0）
npm ci --no-audit --no-fund              exit 0（102 packages，34 s）
npm run build (main)                     exit 0
npx vitest run (main)                    10 failed | 22 passed (32)
git apply solution/fix.patch             exit 0
npm run build (solution)                 exit 0
npx vitest run (solution)                32 passed (32)
```

原始输出：`evidence/clone/{npm_ci,baseline_main,solution_patch}.txt` 与 `clone_summary.txt`
（`baseline_main.txt` 第 8 行首次生成 1200 个文件、耗时 35373 ms；汇总在第 337 行）。

## 6. MANIFEST 自检（按分支自有口径）

- 生成规则：`git ls-files` 去掉 `MANIFEST.sha256` 本身，逐文件 `sha256sum`，按路径排序；
  分支同步 main 的文档与证据后各自重算（不同分支代码文件数不同，故条目数不同）。
- 条目数：`main` 86 项；`solution-ref` / `alt-ref` / `evade-1` / `evade-2` 各 94 项；`evade-3` 95 项
  （条目数 = 该分支受控文件数 − `MANIFEST.sha256` 自身；各分支另含 1 个 `MANIFEST.sha256`）。
- 复验方式：每个分支重新 `git clone -b <branch> file:///D:/ClawHunt/deliverables/p19135-staykit-crossdevice <空目录>`，
  再 `sha256sum -c MANIFEST.sha256`。
- 复验结果（2026-12-29 实测，clone HEAD：main `543d966`、solution-ref `a31b0d8`、alt-ref `10b7816`、
  evade-1 `86e8db5`、evade-2 `68eb2fa`、evade-3 `8733402`）：`main` 86/86 OK；`solution-ref` 94/94 OK；
  `alt-ref` 94/94 OK；`evade-1` 94/94 OK；`evade-2` 94/94 OK；`evade-3` 95/95 OK（无 FAILED）。

## 7. 文档口径与代码一致性

- 文中数字（458 B / 6221 B / 13.583 / 18/18 / 120 原图 + 1080 变体 / 1,771,213 B / 8 表 / 24 民宿 / 96 房型 / 720 晚房价 /
  200 评论）全部来自 `evidence/*.json|txt` 原始输出，可当场复核。
- 偏差如实写在 `TASK.md §8`：evade-1 的拦截例（b1 补了 offsetWidth 断言）、源文件计数口径、
  evade-3 实际红 10 例、s4 的时区/币种口径。
- 未完成标记扫描：六分支用 `git grep -iE` 扫描常见未完成/示例类标记词（本条不写字面量），源码、文档、verifier 与证据 0 命中；唯一命中在 `package-lock.json` 的 3 行，是 vitest 官方依赖包名恰好包含其中一个词形，属锁文件固定内容，不是未完成标记，已如实申报。所有判分用 `data-testid`/class 与契约字段在 TASK §3.6 与 verifier 中同名。

## 8. 尚未验证 / 边界

- 本机无真实移动设备，三宽与触控目标用 Playwright Chromium 视口模拟（`isMobile/hasTouch`），
  未在 iOS Safari 真机复测；`Save-Data` 与 `Sec-CH-UA-Mobile` 用请求头注入。
- 判分依赖本机 PostgreSQL 5433 与已安装的 Chromium 1148（`npx -y playwright@1.49.1 install chromium`），
  未做 Docker 化打包。
- 图片变体本地由 sharp 生成，字体用系统回退；不含真实地图、支付渠道与线上 CDN。
