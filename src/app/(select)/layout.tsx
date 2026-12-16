import type { Metadata, Viewport } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: "Travel Busan",
  description: "부산 여행 지도 · Busan Travel Map · 釜山旅行マップ · 釜山旅遊地圖 · 釜山旅游地图",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#7cc8ec" };

/** 처음 온 사람에게만 보이는 언어 고르는 화면 (고른 뒤에는 proxy.ts 가 바로 지도로 보냄) */
export default function SelectLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
