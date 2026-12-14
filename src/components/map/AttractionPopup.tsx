"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORY_BY_ID } from "@/data/categories";
import type { Attraction } from "@/types/attraction";
import { useBucket } from "../bucket/BucketContext";
import { useRouteSelection } from "@/components/routes/useRouteSelection";
import { ROUTE_BY_ID } from "@/data/routes";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import { FEATURED_COLOR } from "./AttractionLayer";

type Props = {
  attraction: Attraction;
  onClose: () => void;
};

function kakaoMapUrl(a: Attraction) {
  if (a.lat != null && a.lng != null) return `https://map.kakao.com/link/map/${encodeURIComponent(a.name)},${a.lat},${a.lng}`;
  if (a.address) return `https://map.kakao.com/link/search/${encodeURIComponent(a.address)}`;
  return null;
}

/** 마커를 눌렀을 때 보이는 정보 카드 (내용은 data/attractions.xlsx 에서 옴) */
export default function AttractionPopup({ attraction: a, onClose }: Props) {
  const cat = CATEGORY_BY_ID[a.category];
  const [imageFailed, setImageFailed] = useState(false);
  const { has, toggle, ready } = useBucket();
  const { locking, removeRoutes } = useRouteSelection();
  // 담기·빼기 결과를 버튼 옆에 잠깐 보여줌
  const [msg, setMsg] = useState<{ key: number; text: string } | null>(null);
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (text: string) => {
    if (msgTimer.current) clearTimeout(msgTimer.current);
    setMsg({ key: Date.now(), text });
    msgTimer.current = setTimeout(() => setMsg(null), 2200);
  };
  useEffect(
    () => () => {
      if (msgTimer.current) clearTimeout(msgTimer.current);
    },
    [],
  );
  const saved = ready && has(a.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const tel = a.phone?.split(/[,~]/)[0].trim();
  const mapUrl = kakaoMapUrl(a);

  return (
    <div
      role="dialog"
      aria-label={`${a.name} 정보`}
      data-scrollbar
      className="map-pop absolute bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.5rem))] left-3 z-20 max-h-[calc(100%-max(3.25rem,env(safe-area-inset-bottom)+2.5rem)-0.5rem)] w-80 max-w-[calc(100%-5.5rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-[480px]:left-2 max-[480px]:max-w-[calc(100%-5.25rem)] max-[480px]:p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
          style={{ backgroundColor: cat.color }}
        >
          <span aria-hidden="true">{cat.icon}</span>
          {cat.label}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10"
        >
          ✕
        </button>
      </div>

      <div className="mt-2 flex items-start justify-between gap-2">
        <h2
          className="text-lg font-extrabold leading-snug break-keep max-[480px]:text-base"
          style={a.featured ? { color: FEATURED_COLOR } : undefined}
        >
          {a.name}
        </h2>
        {a.featured && (
          <span
            className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-full border-2 border-[#f5a623] bg-[#fff3c4] px-2 py-0.5 text-xs font-extrabold text-[#b86e00]"
            title="주요 명소"
          >
            <span aria-hidden="true" className="text-sm leading-none text-[#f5a623]">
              ★
            </span>
            추천
          </span>
        )}
      </div>

      {a.image && !imageFailed && (
        <figure className="mx-auto mt-2.5 w-full max-w-[min(100%,40dvh)]">
          {/* 사진은 public/images/attractions/명소이름.jpg 또는 외부 주소라 크기를 미리 알 수 없어 일반 img 사용 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={a.image}
            alt={a.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="aspect-square w-full rounded-2xl border-2 border-[#4a3426] bg-[#f3e6cc] object-cover"
          />
          {a.imageCredit && (
            <figcaption className="mt-1 truncate text-right text-[10px] leading-tight opacity-50" title={a.imageCredit}>
              사진: {a.imageCredit}
            </figcaption>
          )}
        </figure>
      )}

      {a.rating != null && (
        <p className="mt-0.5 text-sm" aria-label={`추천도 5점 만점에 ${a.rating}점`}>
          <span className="text-[#f5a623]">{"★".repeat(a.rating)}</span>
          <span className="text-[#4a3426]/25">{"★".repeat(5 - a.rating)}</span>
        </p>
      )}

      {a.description && <p className="mt-2 text-sm leading-relaxed break-keep max-[480px]:text-[13px]">{a.description}</p>}

      <dl className="mt-2 space-y-1 text-sm max-[480px]:text-[13px]">
        {a.address && (
          <div className="flex gap-2">
            <dt className="w-12 shrink-0 font-semibold opacity-60">주소</dt>
            <dd className="break-keep">{a.address}</dd>
          </div>
        )}
        {a.phone && (
          <div className="flex gap-2">
            <dt className="w-12 shrink-0 font-semibold opacity-60">전화</dt>
            <dd>
              <a href={`tel:${tel}`} className="underline decoration-dotted underline-offset-2">
                {a.phone}
              </a>
            </dd>
          </div>
        )}
      </dl>

      {mapUrl && (
        <a
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1 text-xs font-bold shadow-[2px_2px_0_#4a3426] active:translate-y-px"
        >
          카카오맵에서 보기 ↗
        </a>
      )}
      {a.approximate && <p className="mt-2 text-xs opacity-60">※ 지도의 표시 위치는 대략적인 위치입니다.</p>}

      <div className="pointer-events-none sticky -bottom-4 z-10 mt-2 flex items-center justify-end gap-2 max-[480px]:-bottom-3.5">
        {/* 화면 읽기 프로그램이 읽도록 자리는 항상 둠 */}
        <div role="status" aria-live="polite" className="min-w-0">
          {msg && (
            <span
              key={msg.key}
              className="toast-pop block rounded-full border-2 border-[#4a3426] bg-[#fffaf0] px-3 py-1 text-xs font-extrabold whitespace-nowrap text-[#4a3426] shadow-[2px_2px_0_#4a3426]"
            >
              {msg.text}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "버킷리스트에서 빼기" : "버킷리스트에 담기"}
          title={saved ? "버킷리스트에서 빼기" : "버킷리스트에 담기"}
          disabled={!ready}
          onClick={() => {
            // 추천 루트로 담은 곳은 하나만 뺄 수 없음: 확인을 받고 루트째 뺌
            const routeIds = saved ? locking(a.id) : [];
            if (routeIds.length) {
              const names = routeIds.map((id) => `「${ROUTE_BY_ID.get(id)?.title}」`).join(", ");
              const ok = window.confirm(
                `'${a.name}'은(는) ${routeIds.every((id) => ROUTE_BY_ID.get(id)?.group === "walking") ? "걷기" : "추천"} 루트로 담은 곳이라 하나만 뺄 수 없어요.\n삭제하면 ${names} 루트가 전체 삭제돼요.\n\n루트를 전체 삭제할까요?`,
              );
              if (ok) {
                removeRoutes(routeIds);
                flash("루트를 전체 삭제했어요");
              }
              return;
            }
            const r = toggle(a.id);
            flash(
              r === "added"
                ? "🧳 버킷리스트에 추가되었습니다"
                : r === "removed"
                  ? "버킷리스트에서 뺐어요"
                  : r === "full"
                    ? `최대 ${BUCKET_MAX}곳까지 담을 수 있어요`
                    : "이미 담겨 있어요",
            );
          }}
          className={`pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#4a3426] text-lg leading-none shadow-[2px_2px_0_#4a3426] active:translate-y-px disabled:opacity-50 ${
            saved ? "bg-[#e85d5d]" : "bg-[#fffaf0] grayscale-[0.6]"
          }`}
        >
          <span aria-hidden="true">🧳</span>
        </button>
      </div>
    </div>
  );
}
