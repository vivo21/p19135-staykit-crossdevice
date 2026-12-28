// 设备提示读取：Sec-CH-UA-Mobile 为 ?1 才算移动端；Save-Data 为 on 时降级。
// 缺头按保守默认走全量（不因缺头丢字段），UA 不参与判定——客户端提示才是契约。
export interface DeviceHints {
  mobile: boolean;
  saveData: boolean;
}

export function readHints(h: { get(name: string): string | null }): DeviceHints {
  const chMobile = h.get("sec-ch-ua-mobile");
  const saveData = (h.get("save-data") || "").toLowerCase() === "on";
  return { mobile: chMobile === "?1", saveData };
}

export function wantsAvif(accept: string): boolean {
  return /\bimage\/avif\b/i.test(accept);
}

export function wantsWebp(accept: string): boolean {
  return /\bimage\/webp\b/i.test(accept);
}
