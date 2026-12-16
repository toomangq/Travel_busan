import { LOGIN_PROVIDERS } from "@/auth";
import BusanMap from "@/components/map/BusanMap";
import { isLang } from "@/i18n/config";
import { loadLang } from "@/i18n/load";
import { notFound } from "next/navigation";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { messages } = await loadLang(lang);
  return (
    <main className="relative h-dvh">
      {/* 제목·검색창은 지도를 가리지 않게 지도 위 띠에 둠 (BusanMap 의 header) */}
      <BusanMap
        logins={LOGIN_PROVIDERS}
        title={
          <h1 className="rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-4 py-1.5 text-2xl font-extrabold tracking-tight whitespace-nowrap text-[#4a3426] shadow-[3px_4px_0_#4a3426] sm:text-3xl max-[480px]:px-3 max-[480px]:py-1 max-[480px]:text-lg">
            {messages["app.titleMain"]} <span className="text-[#e85d5d]">{messages["app.titleAccent"]}</span>
          </h1>
        }
      />
    </main>
  );
}
