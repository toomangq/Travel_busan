import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BucketProvider } from "@/components/bucket/BucketContext";
import ScrollBars from "@/components/ScrollBars";

export const metadata: Metadata = {
  title: "Travel Busan · 부산 여행 지도",
  description: "부산 명소를 일러스트 지도에서 찾아보세요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 지도 자체에서 핀치 확대를 처리하므로 브라우저 페이지 확대는 막음
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#7cc8ec",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        {/* Pretendard는 Google Fonts에 없어 공식 배포처(jsDelivr CDN)에서 불러옴 */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex h-full min-h-full flex-col overflow-hidden"><BucketProvider>{children}</BucketProvider><ScrollBars /></body>
    </html>
  );
}
