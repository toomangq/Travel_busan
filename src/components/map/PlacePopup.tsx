"use client";

import { useEffect } from "react";
import { kakaoPlaceUrl } from "@/lib/kakaoLink";
import type { Place } from "@/types/place";

type Props = {
  place: Place;
  onClose: () => void;
  onRemove: () => void;
};

/** 담은 '지도에 없는 곳' 핀을 눌렀을 때 보이는 카드 */
export default function PlacePopup({ place: p, onClose, onRemove }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label={`${p.name} 정보`}
      className="map-pop absolute bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.5rem))] left-3 z-20 max-h-[calc(100dvh-7.5rem)] max-sm:max-h-[calc(100dvh-max(3.25rem,env(safe-area-inset-bottom)+2.5rem)-max(0.75rem,env(safe-area-inset-top))-6.75rem)] w-80 max-w-[calc(100%-5.5rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-[480px]:left-2 max-[480px]:max-w-[calc(100%-4.25rem)] max-[480px]:p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-[#e85d5d] px-2.5 py-0.5 text-xs font-bold text-white">📍 {p.type}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10"
        >
          ✕
        </button>
      </div>
      <h2 className="mt-2 text-lg leading-snug font-extrabold break-keep max-[480px]:text-base">{p.name}</h2>
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt={p.name} loading="lazy" className="mt-2.5 aspect-video w-full rounded-2xl border-2 border-[#4a3426] object-cover" />
      )}
      <p className="mt-2 text-sm break-keep max-[480px]:text-[13px]">{p.address}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={kakaoPlaceUrl(p)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1 text-xs font-bold shadow-[2px_2px_0_#4a3426] active:translate-y-px"
        >
          카카오맵에서 보기 ↗
        </a>
        <button type="button" onClick={onRemove} className="text-xs underline decoration-dotted underline-offset-2 opacity-70">
          버킷리스트에서 빼기
        </button>
      </div>
      <p className="mt-2 text-xs opacity-60">※ 지도의 표시 위치는 대략적인 위치입니다. · 자료: 한국관광공사</p>
    </div>
  );
}
