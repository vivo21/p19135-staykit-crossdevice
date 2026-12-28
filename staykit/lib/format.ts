// 日期与金额的展示口径：服务端与浏览器必须得到同一个字符串，
// 所以不用 toLocaleString（依赖运行时区域设置），按东八区与人民币手工格式化。
export function formatCny(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const yuan = Math.floor(abs / 100);
  const frac = abs % 100;
  const withSep = String(yuan).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac === 0 ? `${sign}¥${withSep}` : `${sign}¥${withSep}.${String(frac).padStart(2, "0")}`;
}

export function formatDate(value: string | Date): string {
  if (typeof value === "string") {
    const m = /^(\d{4}-\d{2}-\d{2})/.exec(value);
    if (m) return m[1];
  }
  const d = value instanceof Date ? value : new Date(value);
  const t = new Date(d.getTime() + 8 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}

export function parseYmd(ymd: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function addDays(ymd: string, n: number): string {
  const base = parseYmd(ymd);
  if (Number.isNaN(base)) return ymd;
  const t = new Date(base + n * 86400_000);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = parseYmd(checkIn);
  const b = parseYmd(checkOut);
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  return Math.round((b - a) / 86400_000);
}
