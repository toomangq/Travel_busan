"use client";

import { createContext, Fragment, useContext, useEffect, useMemo } from "react";
import { LANG_COOKIE, rememberLang } from "./config";
import { createLocalizer, type LangData, type Localizer } from "./localizer";

const Ctx = createContext<Localizer | null>(null);

export function I18nProvider({ data, children }: { data: LangData; children: React.ReactNode }) {
  const value = useMemo(() => createLocalizer(data), [data]);
  // 공유받은 /en 같은 주소로 처음 들어온 사람도 다음부터 그 언어로 (이미 고른 언어가 있으면 그대로 둠)
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${LANG_COOKIE}=`))) rememberLang(data.lang);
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
