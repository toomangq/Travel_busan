"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import LanguageList from "./LanguageList";

/** 화면 오른쪽 위 언어 변경 버튼 */
export default function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return (
    <div ref={box} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={t("lang.change")}
        title={t("lang.change")}
        onClick={() => setOpen(!open)}
        className="flex h-[50px] items-center gap-1.5 rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-3 text-sm font-extrabold whitespace-nowrap text-[#4a3426] shadow-[3px_4px_0_#4a3426] active:translate-y-0.5 max-[480px]:h-10 max-[480px]:px-2.5"
      >
        <span aria-hidden="true" className="text-lg leading-none">🌐</span>
        {t("lang.short")}
      </button>
      {open && (
        <div className="map-pop absolute top-full right-0 z-40 mt-2 w-44 rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3 shadow-[4px_5px_0_#4a3426]">
          <LanguageList current={lang} />
        </div>
      )}
    </div>
  );
}
