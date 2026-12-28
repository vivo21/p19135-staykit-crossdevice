import { headers } from "next/headers";
import { readHints, type DeviceHints } from "./device";

// 服务端组件里读设备提示：Next 15 的 headers() 是异步的，这里统一收口。
export async function deviceHints(): Promise<DeviceHints> {
  return readHints(await headers());
}
