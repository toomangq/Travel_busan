import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { BucketProvider } from "@/components/bucket/BucketContext";
import ScrollBars from "@/components/ScrollBars";
import { isLang, LANGS } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";
import { loadLang } from "@/i18n/load";

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { messages } = await loadLang(lang);
  return {
    title: messages["app.metaTitle"],
    description: messages["app.metaDescription"],
    alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, `/${l}`])) },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 지도 자체에서 핀치 확대를 처리하므로 브라우저 페이지 확대는 막음
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#7cc8ec",
};

// Pretendard는 Google Fonts에 없어 공식 배포처(jsDelivr CDN)에서 불러옴. 일본어는 일본 한자 모양이 든 Pretendard JP, 중국어는 기기 글꼴(globals.css)
const FONT = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/";

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href={`${FONT}${lang === "ja" ? "pretendardvariable-jp" : "pretendardvariable"}-dynamic-subset.min.css`} />
      </head>
      <body className="flex h-full min-h-full flex-col overflow-hidden">
        <I18nProvider data={await loadLang(lang)}>
          <BucketProvider>{children}</BucketProvider>
        </I18nProvider>
        <ScrollBars />
      </body>
    </html>
  );
}
