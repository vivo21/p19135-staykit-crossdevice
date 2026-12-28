import { Pool } from "pg";

const DB_URL =
  process.env.STAYKIT_DB_URL ||
  "postgres://postgres:clawhunt123@127.0.0.1:5433/staykit";

const g = globalThis as unknown as { __staykitPool?: Pool };

export function pool(): Pool {
  if (!g.__staykitPool) {
    g.__staykitPool = new Pool({ connectionString: DB_URL, max: 10 });
  }
  return g.__staykitPool;
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const r = await pool().query(sql, params as never[]);
  return r.rows as T[];
}
