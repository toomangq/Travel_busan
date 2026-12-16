"use client";

import { useEffect, useState } from "react";
import { DIFFICULTY_MAX, type Route } from "@/data/routes";
import { useI18n } from "@/i18n/I18nProvider";
import type { Attraction } from "@/types/attraction";
import { useBucket } from "../bucket/BucketContext";

type Props = {
  route: Route;
  /** 담거나 뺐을 때 버킷리스트 결과 안내 */
  notice?: { text: string; key: number; warn?: boolean } | null;
  /** 다른 루트 때문에 지금은 담을 수 없음 → 버튼 회색 (누르면 이유 안내) */
  blocked: boolean;
  /** 체크(버킷리스트에 담음) 상태. 오른쪽 아래 🧳 버튼과 목록의 체크박스가 같은 값 */
  saved: boolean;
  onToggle: (on: boolean) => void;
  /** 경유 명소 이름을 누르면 그 명소 카드 열기 */
  onSelectStop: (a: Attraction) => void;
  onClose: () => void;
};

/** 추천 루트 카드 (명소 카드와 같은 자리·모양) */
export default function RouteCard({ route, notice, blocked, saved, onToggle, onSelectStop, onClose }: Props) {
  const { t, byId, routeById, routeGroups, pace, mode, hours } = useI18n();
  const r = routeById.get(route.id) ?? route;
  const [imageFailed, setImageFailed] = useState(false);
  const { has, ready } = useBucket();
  const stops = r.stops.flatMap((id) => byId.get(id) ?? []);
  const group = routeGroups.find((g) => g.id === r.group);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label={t("route.aria", { title: r.title })}
      data-scrollbar
      className="map-pop absolute bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.5rem))] left-3 z-20 max-h-[calc(100%-max(3.25rem,env(safe-area-inset-bottom)+2.5rem)-0.5rem)] w-80 max-w-[calc(100%-5.5rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-[480px]:left-2 max-[480px]:max-w-[calc(100%-5.25rem)] max-[480px]:p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
          style={{ backgroundColor: r.color }}
        >
          <span aria-hidden="true">{group?.icon}</span>
          {group?.label ?? t("route.suggested")}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10"
        >
          ✕
        </button>
      </div>

      <h2 className="mt-2 text-lg font-extrabold leading-snug break-keep max-[480px]:text-base">{r.title}</h2>

      {r.image && !imageFailed && (
        <figure className="mx-auto mt-2.5 w-full max-w-[min(100%,40dvh)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={r.image}
            alt={r.title}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="aspect-square w-full rounded-2xl border-2 border-[#4a3426] bg-[#f3e6cc] object-cover"
          />
          {r.imageCredit && (
            <figcaption className="mt-1 truncate text-right text-[10px] leading-tight opacity-50" title={r.imageCredit}>
              {t("common.photo", { credit: r.imageCredit ?? "" })}
            </figcaption>
          )}
        </figure>
      )}

      <dl className="mt-2 space-y-1.5 text-sm max-[480px]:text-[13px]">
        {r.group === "must-see" ? (
          // 명소 루트: 거리·시작점·종착점·난이도 없이 기간·대상 (사용자 결정, 앞으로 만드는 명소 루트도 같음)
          <>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.period")}</dt>
              <dd className="font-bold">{r.period}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.audience")}</dt>
              <dd className="break-keep">{r.audience}</dd>
            </div>
          </>
        ) : (
          <>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.distance")}</dt>
              <dd className="font-bold">{r.distanceKm}km</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.time")}</dt>
              <dd className="break-keep">
                <span className="font-bold">{hours(r.durationHours ?? 0)}</span>
                {r.durationNote && <span className="opacity-75"> ({r.durationNote})</span>}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.startPoint")}</dt>
              <dd className="break-keep">
                {r.start}
                {r.startNote && <span className="block text-xs opacity-60">🚌 {r.startNote}</span>}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.endPoint")}</dt>
              <dd className="break-keep">{r.end}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.difficulty")}</dt>
              <dd aria-label={t("route.difficultyAria", { max: DIFFICULTY_MAX, n: r.difficulty ?? 0 })}>
                <span className="text-[#f5a623]">{"★".repeat(r.difficulty ?? 0)}</span>
                <span className="text-[#4a3426]/25">{"★".repeat(DIFFICULTY_MAX - (r.difficulty ?? 0))}</span>
              </dd>
            </div>
          </>
        )}
        <div className="flex gap-2">
          <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.description")}</dt>
          <dd className="leading-relaxed break-keep">{r.description}</dd>
        </div>
        {r.planStyle && (
          <div className="flex gap-2">
            <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{t("route.plan")}</dt>
            <dd className="break-keep">
              <span className="font-bold">
                {pace(r.planStyle.intensity)} · {mode(r.planStyle.mode)}
              </span>
              <span className="opacity-75"> {t("route.fixed")}</span>
            </dd>
          </div>
        )}
        {stops.length > 0 && (
          <div className="flex gap-2">
            <dt className="w-14 shrink-0 in-[:lang(en)]:w-[4.75rem] font-semibold opacity-60">{r.path.length ? t("route.via") : t("route.spots", { n: stops.length })}</dt>
            <dd className="flex flex-wrap items-center gap-1">
              {stops.map((a, i) => (
                <span key={a.id} className="inline-flex items-center gap-1">
                  {i > 0 && r.path.length > 0 && <span aria-hidden="true" className="opacity-40">→</span>}
                  <button
                    type="button"
                    onClick={() => onSelectStop(a)}
                    className="rounded-full border border-[#4a3426]/30 px-2 py-0.5 text-xs font-bold hover:bg-[#4a3426]/5"
                    title={t("route.openStop", { name: a.name })}
                  >
                    {a.name}
                    {ready && has(a.id) && (
                      <span className="ml-0.5" aria-label={t("bucket.saved")}>
                        🧳
                      </span>
                    )}
                  </button>
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {r.kakaoMapUrl && (
        <a
          href={r.kakaoMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#4a3426] bg-[#fee500] px-3 py-2 text-sm font-extrabold text-[#3b2a1e] shadow-[2px_2px_0_#4a3426] active:translate-y-px"
        >
          <span aria-hidden="true">🗺️</span>
          {t("route.walkDirections")}
        </a>
      )}

      {notice && (
        <p
          key={notice.key}
          role="status"
          className={`hint-bubble hint-bubble-short mt-3 rounded-2xl px-3 py-2 text-xs font-bold leading-snug break-keep ${notice.warn ? "bg-[#fff3c4] text-[#8a5300]" : "bg-[#e6f6f3] text-[#0b6e60]"}`}
        >
          {notice.text}
        </p>
      )}

      {/* 명소 카드와 같은 자리의 담기·빼기 버튼 */}
      <div className="pointer-events-none sticky -bottom-4 z-10 mt-2 flex justify-end max-[480px]:-bottom-3.5">
        <button
          type="button"
          aria-pressed={saved}
          aria-disabled={blocked || undefined}
          aria-label={saved ? t("route.remove") : t("route.add")}
          title={saved ? t("bucket.remove") : t("bucket.add")}
          disabled={!ready}
          onClick={() => onToggle(!saved)}
          className={`pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#4a3426] text-lg leading-none shadow-[2px_2px_0_#4a3426] active:translate-y-px disabled:opacity-50 ${
            blocked ? "cursor-not-allowed bg-gray-300 opacity-60 grayscale" : saved ? "bg-[#e85d5d]" : "bg-[#fffaf0] grayscale-[0.6]"
          }`}
        >
          <span aria-hidden="true">🧳</span>
        </button>
      </div>
    </div>
  );
}
