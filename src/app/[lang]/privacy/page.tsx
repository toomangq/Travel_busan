import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLang } from "@/i18n/config";
import { loadLang } from "@/i18n/load";

/** 공개 문의 주소 (사용자 결정) */
const CONTACT = "toomang1@naver.com";

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: (await loadLang(lang)).messages["privacy.title"] } : {};
}

/** 개인정보 안내. 저장하는 항목(src/auth.ts, src/lib/userPlans.ts)을 바꾸면 여기 글(privacy.*)도 5개 언어 모두 고칠 것 */
export default async function Privacy({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { messages: m } = await loadLang(lang);
  const parts = [
    [m["privacy.keepTitle"], m["privacy.keep"]],
    [m["privacy.notTitle"], m["privacy.not"]],
    [m["privacy.whereTitle"], m["privacy.where"]],
    [m["privacy.deleteTitle"], m["privacy.delete"]],
  ];
  return (
    <main data-scrollbar className="h-dvh overflow-y-auto bg-[#fffaf0] px-5 py-8 text-[#3b2a1e]">
      <article className="mx-auto max-w-xl break-keep">
        <h1 className="text-2xl font-extrabold">{m["privacy.title"]}</h1>
        <p className="mt-3 text-sm leading-6">{m["privacy.intro"]}</p>
        {parts.map(([title, body]) => (
          <section key={title} className="mt-6">
            <h2 className="font-extrabold">{title}</h2>
            <p className="mt-1.5 text-sm leading-6">{body}</p>
          </section>
        ))}
        <section className="mt-6">
          <h2 className="font-extrabold">{m["privacy.contactTitle"]}</h2>
          <p className="mt-1.5 text-sm leading-6">
            {m["privacy.contact"]}{" "}
            <a href={`mailto:${CONTACT}`} className="font-bold underline underline-offset-2">
              {CONTACT}
            </a>
          </p>
        </section>
        <a href={`/${lang}`} className="mt-8 inline-block rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-4 py-2 text-sm font-extrabold">
          {m["privacy.back"]}
        </a>
      </article>
    </main>
  );
}
