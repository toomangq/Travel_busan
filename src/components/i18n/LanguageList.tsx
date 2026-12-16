"use client";

import { LANG_NAMES, LANGS, rememberLang, type Lang } from "@/i18n/config";

/** 언어 고르기 단추들. 고르면 기억하고 그 언어 지도로 이동 (버킷·일정은 브라우저에 있어 그대로 남음) */
export default function LanguageList({ current }: { current?: Lang }) {
  return (
    <ul className="space-y-2">
      {LANGS.map((l) => (
        <li key={l}>
          <a
            href={`/${l}`}
            lang={l}
            hrefLang={l}
            aria-current={l === current ? "true" : undefined}
            onClick={() => rememberLang(l)}
            className={`block rounded-2xl border-2 border-[#4a3426] px-4 py-2.5 text-center text-base font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px ${l === current ? "bg-[#ffd166]" : "bg-white hover:bg-[#ffd166]/40"}`}
          >
            {LANG_NAMES[l]}
          </a>
        </li>
      ))}
    </ul>
  );
}
