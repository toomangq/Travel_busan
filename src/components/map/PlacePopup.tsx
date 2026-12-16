"use client";

import { useEffect } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { googleMapUrl, kakaoPlaceUrl } from "@/lib/kakaoLink";
import type { Place } from "@/types/place";

type Props = {
  place: Place;
  onClose: () => void;
  onRemove: () => void;
};

/** 담은 '지도에 없는 곳' 핀을 눌렀을 때 보이는 카드 */
export default function PlacePopup({ place: p, onClose, onRemove }: Props) {
  const { t, lang, placeType } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label={t("card.aria", { name: p.name })}
      data-scrollbar
      className="map-pop absolute bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.5rem))] left-3 z-20 max-h-[calc(100%-max(3.25rem,env(safe-area-inset-bottom)+2.5rem)-0.5rem)] w-80 max-w-[calc(100%-5.5rem)] sm:in-data-plan-open:z-50 md:in-data-plan-open:left-[24.75rem] md:in-data-plan-open:max-w-[calc(100%-30.25rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-[480px]:left-2 max-[480px]:max-w-[calc(100%-5.25rem)] max-[480px]:p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-[#e85d5d] px-2.5 py-0.5 text-xs font-bold text-white">📍 {placeType(p.type)}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10"
        >
          ✕
        </button>
      </div>
      <h2 className="mt-2 text-lg leading-snug font-extrabold break-keep max-[480px]:text-base">{p.name}</h2>
      {p.image && (
        <figure className="mx-auto mt-2.5 w-full max-w-[min(100%,40dvh)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image} alt={p.name} loading="lazy" className="aspect-square w-full rounded-2xl border-2 border-[#4a3426] bg-[#f3e6cc] object-cover" />
          <figcaption className="mt-1 truncate text-right text-[10px] leading-tight opacity-50">{t("common.photo", { credit: t("common.tourOrg") })}</figcaption>
        </figure>
      )}
      {p.address && (
        <dl className="mt-2 text-sm max-[480px]:text-[13px]">
          <div className="flex gap-2">
            <dt className="w-12 in-[:lang(en)]:w-16 shrink-0 font-semibold opacity-60">{t("card.address")}</dt>
            <dd className="break-keep">{p.address}</dd>
          </div>
        </dl>
      )}
      <a
        href={kakaoPlaceUrl(p)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 mr-2 inline-flex items-center gap-1 rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1 text-xs font-bold shadow-[2px_2px_0_#4a3426] active:translate-y-px"
        >
        {t("card.kakao")}
      </a>
      {lang !== "ko" && (
        <a href={googleMapUrl(p)} target="_blank" rel="noreferrer" className="mt-2 mr-1 inline-flex items-center gap-1 rounded-full border-2 border-[#4a3426] bg-white px-3 py-1 text-xs font-bold shadow-[2px_2px_0_#4a3426] active:translate-y-px">
          {t("card.google")}
        </a>
      )}
      <p className="mt-2 text-xs opacity-60">{t("card.placeNote")}</p>
      {/* 명소 카드와 같은 자리·모양의 버튼 (담은 곳만 이 카드가 열리므로 빼기만) */}
      <div className="pointer-events-none sticky -bottom-4 z-10 mt-2 flex justify-end max-[480px]:-bottom-3.5">
        <button
          type="button"
          aria-pressed
          aria-label={t("bucket.remove")}
          title={t("bucket.remove")}
          onClick={onRemove}
          className="pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#4a3426] bg-[#e85d5d] text-lg leading-none shadow-[2px_2px_0_#4a3426] active:translate-y-px"
        >
          <span aria-hidden="true">🧳</span>
        </button>
      </div>
    </div>
  );
}
