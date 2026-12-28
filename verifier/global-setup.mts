// 判分前置（一次）：端口占用检查 → 重建 staykit 库 → migrate → seed → 图片变体
// → 确认构建产物 → 拉起 next start。任何一步失败直接终止并给出可操作错误。
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawnSync } from "node:child_process";
import * as H from "./harness";

function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port });
    const fail = () => {
      s.destroy();
      resolve(false);
    };
    s.setTimeout(800);
    s.once("connect", () => {
      s.destroy();
      resolve(true);
    });
    s.once("error", fail);
    s.once("timeout", fail);
  });
}

export default async function setup(): Promise<() => Promise<void>> {
  if (await portInUse(H.PORT)) {
    throw new Error(`端口 ${H.PORT} 已被占用：判分固定端口（8206）必须先释放`);
  }

  const pg = (await import("pg")).default;
  const admin = new pg.Client({
    host: "127.0.0.1",
    port: 5433,
    user: "postgres",
    password: "clawhunt123",
    database: "postgres",
  });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${H.DB_NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${H.DB_NAME}`);
  await admin.end();
  process.stdout.write(`[global-setup] ${H.DB_NAME} 库已重建\n`);

  const run = (rel: string, label: string) => {
    const r = spawnSync(process.execPath, [path.join(H.ROOT, rel)], {
      cwd: H.ROOT,
      env: { ...process.env, STAYKIT_DB_URL: H.DB_URL },
      encoding: "utf8",
      timeout: 240000,
    });
    if (r.status !== 0) {
      throw new Error(`${label} 失败 (exit=${r.status}):\n${(r.stderr || r.stdout || "").slice(-800)}`);
    }
    process.stdout.write(`[global-setup] ${label} ok: ${(r.stdout || "").trim().split("\n").slice(-1)[0]}\n`);
  };

  run("staykit/scripts/migrate.js", "migrate");
  run("staykit/scripts/seed.mjs", "seed");
  run("staykit/scripts/build-images.mjs", "build-images");

  if (!fs.existsSync(path.join(H.ROOT, "staykit", ".next", "BUILD_ID"))) {
    throw new Error("缺少 staykit/.next：先执行 npm run build（或直接跑 verifier/run.sh）");
  }

  const server = H.startServer(path.join(H.ROOT, ".verifier-server.log"));
  try {
    await H.waitForHealth();
    process.stdout.write(`[global-setup] staykit 已就绪 ${H.BASE}\n`);
  } catch (e) {
    H.stopServer(server);
    throw new Error(`${(e as Error).message}\n服务日志见 .verifier-server.log`);
  }

  return async () => {
    H.stopServer(server);
    await H.closePool();
  };
}
