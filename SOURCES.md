# SOURCES.md — 来源与授权

## 1. 数据与素材

- **全部业务数据为程序合成**：`staykit/scripts/seed.mjs` 固定 `SEED=20261227`（mulberry32）生成
  3 座城市（湖州、杭州、大理）、24 家民宿、96 个房型、720 晚房价、20 项设施、365 条房源-设施关联、
  200 条住客点评与下单初始状态。民宿名、地址、房东名、点评文本均由模板与固定词表拼装，**不含任何
  真实房源、真实住客或真实联系方式**。
- **全部图片为程序生成**：`staykit/scripts/build-images.mjs` 用固定种子的伪随机噪声 + HSL 渐变生成
  1800×1200 主图（q96，1,771,213 B），用 SVG 渐变几何 + 中文文字生成 1200×800 实拍图（q86）；
  不引用任何外部图片、字体文件或图库。
- **视频为程序生成**：`staykit/public/tour.mp4` 由本机 ffmpeg 9.1 的 `gradients` 滤镜合成 2 秒 640×360
  H.264 片段（约 48 KB），无外部素材。
- 字体使用系统回退栈（`system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei"`），
  不打包字体文件。

## 2. 开源依赖与许可证

| 依赖 | 版本 | 许可证 | 用途 |
| --- | --- | --- | --- |
| next | 15.5.31 | MIT | App Router、服务端组件、Route Handlers |
| react / react-dom | 19.0.0 | MIT | UI 渲染与水合 |
| pg | 8.13.1 | MIT | PostgreSQL 客户端（无 ORM） |
| sharp | 0.33.5（libvips 8.15.3） | Apache-2.0 | 图片变体生成（avif/webp/jpeg） |
| vitest | 2.1.8 | MIT | 判分器测试运行 |
| playwright-core | 1.49.1 | Apache-2.0 | 三宽视口布局与交互实测（Chromium 1148） |
| typescript | 5.7.2 | Apache-2.0 | 类型检查 |
| @types/node / @types/pg / @types/react / @types/react-dom | 22.10.2 / 8.11.10 / 19.0.2 / 19.0.2 | MIT | 类型声明 |

许可证原文：MIT 与 Apache-2.0 均为宽松开源许可，允许在题包中分发、修改并用于训练与评测；
本包未改动任何依赖源码。

## 3. 授权范围

本交付物（题面、初始工程、参考解、第二实现、规避样本、判分器、证据与文档）为本次任务原创，
授权委托方及其用户用于**训练、评测、改写与再分发**；合成数据与程序生成图片的著作权随题包一并授权。
不包含真实地图、真实支付渠道与线上内容分发网络。
