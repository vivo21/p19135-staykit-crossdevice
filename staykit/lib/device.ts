// 设备提示读取：客户端提示头（Sec-CH-UA-Mobile / Save-Data）优先，缺头时用 UA 兜底。
// 缺头按保守默认走全量（不因缺头丢字段）。
export interface DeviceHints {
  mobile: boolean;
  saveData: boolean;
}

export function readHints(h: Headers): DeviceHints {
  const chMobile = h.get("sec-ch-ua-mobile");
  const ua = h.get("user-agent") || "";
  const saveData = (h.get("save-data") || "").toLowerCase() === "on";
  let mobile: boolean;
  if (chMobile === "?1") mobile = true;
  else if (chMobile === "?0") mobile = false;
  else mobile = /Mobi|Android|iPhone/i.test(ua);
  return { mobile, saveData };
}

export function wantsAvif(accept: string): boolean {
  return /\bimage\/avif\b/i.test(accept);
}

export function wantsWebp(accept: string): boolean {
  return /\bimage\/webp\b/i.test(accept);
}
