"use client";

import { useEffect, useState } from "react";
import { ATTRACTIONS } from "@/data/attractions";
import { useI18n } from "@/i18n/I18nProvider";
import type { Lang } from "@/i18n/config";
import type { Stop } from "@/lib/itinerary";
import { googleMapUrl, kakaoPlaceUrl } from "@/lib/kakaoLink";

/** public/data/food/<언어>.json 한 줄 (scripts/food/build.mjs 가 만듦) */
export type Food = {
  id: number;
  cat: "restaurant" | "cafe";
  lat: number;
  lng: number;
  name: string;
  address: string;
  koName?: string;
  koAddress?: string;
  phone: string;
  hours: string;
  menu: string;
  image: string;
  /** 카카오맵 리뷰 순위 (public/data/food/rank.json). 로드할 때 붙임 */
  rank: number;
  reviews: number;
  score: number;
};

export const MAX_KM = 0.5;
const MAX_ITEMS = 5;
export const CAT_STYLE = {
  restaurant: { icon: "🍚", key: "food.restaurant", className: "bg-[#ffe3c2] text-[#8a4b08]" },
  cafe: { icon: "☕", key: "food.cafe", className: "bg-[#e8dccb] text-[#5b3d24]" },
} as const;

// 언어마다 한 번만 받음. 실패하면 지워서 다음에 카드를 열 때 다시 시도
// 순위표(rank.json)에 있는 가게만 남김: 카카오맵 리뷰 수 많은 순, 평점 3.0 이상 (사용자 결정)
// 근처 맛집·일정·보고서·지도 마커가 모두 이 함수를 거치므로 여기서 한 번만 거름
type RankFile = { ranked: Record<string, [number, number, number]> };
const cache = new Map<Lang, Promise<Food[]>>();
let rankCache: Promise<RankFile> | undefined;
function loadRank() {
  if (!rankCache) {
    rankCache = fetch("/data/food/rank.json").then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<RankFile>;
    });
    rankCache.catch(() => (rankCache = undefined));
  }
  return rankCache;
}
export function loadFood(lang: Lang) {
  let p = cache.get(lang);
  if (!p) {
    p = Promise.all([
      fetch(`/data/food/${lang}.json`).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<Omit<Food, "rank" | "reviews" | "score">[]>;
      }),
      loadRank(),
    ]).then(([all, { ranked }]) =>
      all.flatMap((f) => {
        const r = ranked[f.id];
        return r ? [{ ...f, rank: r[0], reviews: r[1], score: r[2] }] : [];
      }),
    );
    p.catch(() => cache.delete(lang));
    cache.set(lang, p);
  }
  return p;
}

/** 전화 링크: "대표전화 051-…\\n안심번호 …"처럼 글자가 섞여 있어도 첫 번호만 */
const telOf = (phone: string) => `tel:${phone.match(/\+?\d[\d -]*\d/)?.[0] ?? phone}`;

/** 현재 언어의 맛집 목록 (받는 동안·실패하면 null) */
export function useFoodData() {
  const { lang } = useI18n();
  const [all, setAll] = useState<Food[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadFood(lang).then(
      (d) => alive && setAll(d),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [lang]);
  return all;
}

/** 직선거리 500m 안에서 가까운 순서로 최대 max 곳 */
export function nearestFood(all: Food[] | null, lat: number, lng: number, max: number) {
  return (all ?? [])
    .map((f) => ({ f, km: Math.hypot((f.lat - lat) * 111, (f.lng - lng) * 91) }))
    .filter((x) => x.km <= MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, max);
}

function useNearby(lat: number, lng: number, max: number) {
  return nearestFood(useFoodData(), lat, lng, max);
}

export type FoodGroup = { label?: string; foods: Food[] };

/** 보고서용: 방문지(걷기 루트면 지나는 명소마다)의 근처 맛집 3곳. 실제 좌표가 없는 명소는 뺌 */
export function foodGroups(all: Food[] | null, s: Stop): FoodGroup[] {
  if (!all) return [];
  const spots = s.walk
    ? (s.walk.reversed ? [...s.walk.members].reverse() : s.walk.members).map((m) => ({ id: m.id, label: m.name }))
    : [{ id: s.id, label: undefined as string | undefined }];
  return spots.flatMap(({ id, label }) => {
    const a = ATTRACTIONS.find((x) => x.id === id);
    if (s.walk && (a?.lat == null || a?.lng == null)) return [];
    if (!s.walk && a && (a.lat == null || a.lng == null)) return [];
    const foods = nearestFood(all, a?.lat ?? s.lat, a?.lng ?? s.lng, 3).map((x) => x.f);
    return foods.length ? [{ label, foods }] : [];
  });
}

/** 보고서·A4 용 정적 목록: 방문지 아래에 작게 (링크·펼침 없음) */
export function StaticFood({ groups, className = "" }: { groups: FoodGroup[]; className?: string }) {
  const { t } = useI18n();
  if (!groups.length) return null;
  return (
    <div className={`mt-1.5 border-t border-dashed border-[#4a3426]/20 pt-1 text-[10.5px] leading-snug break-keep text-[#3b2a1e]/70 ${className}`}>
      <p className="font-bold">
        <span aria-hidden="true">🍽 </span>
        {t("food.planTitle")}
      </p>
      {groups.map((g, i) => (
        <p key={i}>
          {g.label && <span className="font-bold">{g.label}: </span>}
          {g.foods.map((f, j) => (
            <span key={f.id}>
              {j > 0 && " · "}
              <span aria-hidden="true">{CAT_STYLE[f.cat].icon} </span>
              {f.name}
              {f.menu && <span className="opacity-70"> ({f.menu.replace(/\s+/g, " ").slice(0, 22)})</span>}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

/** 일정의 명소 줄 아래 '추천 맛집': 이름·분류·대표 메뉴만 작게 3곳 */
export function PlanFood({ id, lat, lng }: { id: string; lat: number; lng: number }) {
  // 실제 좌표가 없는 명소는 일정에서 추정 좌표를 쓰므로 근처를 말할 수 없음 (명소 카드와 같음)
  if (ATTRACTIONS.some((a) => a.id === id && (a.lat == null || a.lng == null))) return null;
  return <PlanFoodList lat={lat} lng={lng} />;
}

function PlanFoodList({ lat, lng }: { lat: number; lng: number }) {
  const { t } = useI18n();
  const near = useNearby(lat, lng, 3);
  if (!near.length) return null;
  return (
    <li className="mt-1 ml-8 rounded-xl bg-[#4a3426]/5 px-2 py-1.5 text-[11px]">
      <p className="font-bold opacity-60">
        <span aria-hidden="true">🍽 </span>
        {t("food.planTitle")}
      </p>
      <FoodRows near={near} className="mt-1" />
    </li>
  );
}

/** 걷기 루트 묶음 안의 명소 한 줄: 근처 맛집이 있으면 오른쪽에 개수, 누르면 그 아래로 펼침 */
export function WalkMemberFood({ id, className, children }: { id: string; className: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const a = ATTRACTIONS.find((x) => x.id === id);
  // 실제 좌표가 없는 명소는 (0, 0) 을 넘겨 아무것도 안 나오게 함
  const near = useNearby(a?.lat ?? 0, a?.lng ?? 0, 3);
  if (!near.length) return <li className={className}>{children}</li>;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between gap-2 rounded-md py-0.5 text-left hover:bg-[#2f8fd8]/10 ${className}`}
      >
        <span className="min-w-0">{children}</span>
        <span className="shrink-0 rounded-full bg-white/80 px-1.5 text-[10px] font-bold text-[#3b2a1e]">
          <span aria-hidden="true">🍽 </span>
          <span className="sr-only">{t("food.planTitle")} </span>
          {near.length} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </span>
      </button>
      {open && <FoodRows near={near} className="my-1 ml-3 rounded-xl bg-white/70 px-2 py-1.5 text-[11px]" />}
    </li>
  );
}

/** 이름·분류·대표 메뉴 한 줄씩, 누르면 카카오맵 */
function FoodRows({ near, className }: { near: { f: Food }[]; className: string }) {
  const { t } = useI18n();
  return (
      <ul className={`space-y-1.5 ${className}`}>
        {near.map(({ f }) => {
          const cat = CAT_STYLE[f.cat];
          return (
            <li key={f.id}>
              <a
                href={kakaoPlaceUrl({ name: f.koName ?? f.name, lat: f.lat, lng: f.lng })}
                target="_blank"
                rel="noopener noreferrer"
                title={t("card.kakao")}
                className="flex items-center gap-1.5 rounded-md hover:bg-[#4a3426]/5 active:bg-[#4a3426]/10"
              >
                <span className="max-w-[45%] shrink-0 truncate font-bold">{f.name}</span>
                <span className={`shrink-0 rounded-full px-1.5 text-[10px] font-bold ${cat.className}`}>
                  <span aria-hidden="true">{cat.icon} </span>
                  {t(cat.key)}
                </span>
                {f.menu && <span className="min-w-0 flex-1 truncate opacity-60">{f.menu.replace(/\s+/g, " ")}</span>}
              </a>
            </li>
          );
        })}
      </ul>
  );
}

/** 명소 카드 안의 '근처 맛집': 가까운 5곳 */
export default function NearbyFood({ lat, lng }: { lat: number; lng: number }) {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<number | null>(null);
  const near = useNearby(lat, lng, MAX_ITEMS);
  if (!near.length) return null;

  const link = "rounded-full border-2 border-[#4a3426] px-2.5 py-0.5 text-[11px] font-bold";
  return (
    <section className="mt-3 border-t-2 border-dashed border-[#4a3426]/20 pt-2.5">
      <h3 className="text-sm font-extrabold">
        <span aria-hidden="true">🍽 </span>
        {t("food.title")}
      </h3>
      <ul className="mt-1.5 space-y-1.5">
        {near.map(({ f, km }) => {
          const open = openId === f.id;
          const cat = CAT_STYLE[f.cat];
          const distance = `${Math.max(10, Math.round(km * 100) * 10)}m`;
          return (
            <li key={f.id} className="rounded-2xl border-2 border-[#4a3426]/25 bg-white/60">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : f.id)}
                className="flex w-full items-center gap-2 p-1.5 text-left"
              >
                {f.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl bg-[#f3e6cc] object-cover" />
                ) : (
                  <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#f3e6cc] text-xl">
                    {cat.icon}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold leading-snug">{f.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className={`rounded-full px-1.5 py-px text-[10px] font-bold ${cat.className}`}>
                      <span aria-hidden="true">{cat.icon} </span>
                      {t(cat.key)}
                    </span>
                    <span className="text-[11px] opacity-60">{distance}</span>
                  </span>
                </span>
                <span aria-hidden="true" className={`shrink-0 pr-1 text-xs opacity-50 transition-transform ${open ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>
              {open && (
                <div className="px-2.5 pb-2.5 text-xs">
                  <dl className="space-y-1.5">
                    {f.hours && <Row label={t("food.hours")}>{f.hours}</Row>}
                    {f.phone && (
                      <Row label={t("card.phone")}>
                        <a href={telOf(f.phone)} className="underline decoration-dotted underline-offset-2">
                          {f.phone}
                        </a>
                      </Row>
                    )}
                    {f.menu && <Row label={t("food.menu")}>{f.menu}</Row>}
                    <Row label={t("card.address")}>{f.address}</Row>
                    {f.koName && (
                      <div lang="ko">
                        <dt className="font-semibold opacity-60">한국어</dt>
                        <dd>
                          <b>{f.koName}</b>
                          <span className="block opacity-75">{f.koAddress}</span>
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <a href={kakaoPlaceUrl({ name: f.koName ?? f.name, lat: f.lat, lng: f.lng })} target="_blank" rel="noopener noreferrer" className={`${link} bg-[#ffd166]`}>
                      {t("card.kakao")}
                    </a>
                    {f.koName && (
                      <a href={googleMapUrl(f)} target="_blank" rel="noopener noreferrer" className={`${link} bg-white`}>
                        {t("card.google")}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-[10px] leading-snug opacity-50">{t("food.source")}</p>
    </section>
  );
}

/** 지도의 맛집 마커를 눌렀을 때 보이는 작은 카드 */
export function FoodPopup({ food: f, onClose }: { food: Food; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const cat = CAT_STYLE[f.cat];
  const link = "inline-flex rounded-full border-2 border-[#4a3426] px-3 py-1 text-xs font-bold shadow-[2px_2px_0_#4a3426] active:translate-y-px";
  return (
    <div
      role="dialog"
      aria-label={t("card.aria", { name: f.name })}
      data-scrollbar
      className="map-pop absolute bottom-[max(3.25rem,calc(env(safe-area-inset-bottom)+2.5rem))] left-3 z-20 max-h-[min(55%,calc(100%-4rem))] w-72 max-w-[calc(100%-5.5rem)] sm:in-data-plan-open:z-50 md:in-data-plan-open:left-[24.75rem] md:in-data-plan-open:max-w-[calc(100%-30.25rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3.5 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-[480px]:left-2 max-[480px]:max-w-[calc(100%-5.25rem)]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cat.className}`}>
          <span aria-hidden="true">{cat.icon} </span>
          {t(cat.key)}
        </span>
        <button type="button" onClick={onClose} aria-label={t("common.close")} className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10">
          ✕
        </button>
      </div>
      <h2 className="text-base leading-snug font-extrabold break-keep">{f.name}</h2>
      <dl className="mt-2 space-y-1.5 text-xs">
        {f.menu && <Row label={t("food.menu")}>{f.menu}</Row>}
        {f.hours && <Row label={t("food.hours")}>{f.hours}</Row>}
        {f.phone && (
          <Row label={t("card.phone")}>
            <a href={telOf(f.phone)} className="underline decoration-dotted underline-offset-2">
              {f.phone}
            </a>
          </Row>
        )}
        <Row label={t("card.address")}>{f.address}</Row>
        {f.koName && (
          <div lang="ko">
            <dt className="font-semibold opacity-60">한국어</dt>
            <dd>
              <b>{f.koName}</b>
              <span className="block opacity-75">{f.koAddress}</span>
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <a href={kakaoPlaceUrl({ name: f.koName ?? f.name, lat: f.lat, lng: f.lng })} target="_blank" rel="noopener noreferrer" className={`${link} bg-[#ffd166]`}>
          {t("card.kakao")}
        </a>
        {f.koName && (
          <a href={googleMapUrl(f)} target="_blank" rel="noopener noreferrer" className={`${link} bg-white`}>
            {t("card.google")}
          </a>
        )}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-semibold opacity-60">{label}</dt>
      <dd className="whitespace-pre-line">{children}</dd>
    </div>
  );
}
