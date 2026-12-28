import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StayKit 民宿预订",
  description: "民宿预订详情门户：按晚房价、可订日期与住客点评",
};

// 视口只声明宽度与初始缩放，不禁用用户缩放（可访问性要求）。
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
