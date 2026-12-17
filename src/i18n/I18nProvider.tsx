"use client";

import { createContext, Fragment, useContext, useEffect, useMemo } from "react";
import { LANG_COOKIE, rememberLang } from "./config";
import { createLocalizer, type LangData, type Localizer } from "./localizer";

const Ctx = createContext<Localizer | null>(null);

export function I18nProvider({ data, children }: { data: LangData; children: React.ReactNode }) {
  const value = useMemo(() => createLocalizer(data), [data]);
  // 지금 보는 화면의 언어를 쿠키에 맞춰 둠: 공유받은 /en 주소, 뒤로 가기로 돌아온 화면, 다른 탭에서 바꾼 뒤 이 탭으로 돌아온 경우에도
  // 로그인 취소 후 "/" 로 돌아올 때 화면과 다른 언어로 가지 않게
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "hidden") return;
      if (!document.cookie.split("; ").includes(`${LANG_COOKIE}=${data.lang}`)) rememberLang(data.lang);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [data.lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** 화면 문구 t()와 명소·루트 등의 번역된 값 */
export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n은 I18nProvider 안에서만 쓸 수 있어요");
  return v;
}

/** 문구 안의 **글자** 를 굵게 */
export function Rich({ text }: { text: string }) {
  return text.split("**").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>));
}
