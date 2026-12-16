"use client";

import { useMemo } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import { kakaoPlaceUrl } from "@/lib/kakaoLink";
import type { Attraction } from "@/types/attraction";
import type { Place } from "@/types/place";
import { useBucket } from "../bucket/BucketContext";
import { useRouteSelection } from "../routes/useRouteSelection";

const key = (name: string) => name.replace(/\s+/g, "").toLowerCase();

/** 비교할 이름들: 전체 → 괄호 앞 → 괄호 안 (외국어 서비스는 "Haeundae Beach (해운대해수욕장)"처럼 한국어를 붙이기도 함) */
const namesOf = (full: string) => {
  const name = full.replace(/\s*[(（]\s*(부산|釜山|Busan)\s*[)）]/gi, ""); // "福泉寺(釜山)(복천사(부산))"처럼 붙은 지역 표시
  const m = name.match(/^(.+?)\s*[(（]([^)）]+)[)）]\s*$/);
  return m ? [name, m[1], m[2]] : [name];
};

type Props = {
  places: Place[];
  /** 지도에 이미 있는 명소를 눌렀을 때 */
  onSelect: (a: Attraction) => void;
  /** 한국어 서비스에서 찾은 결과 (외국어 화면이면 안내) */
  korean?: boolean;
};

/** TourAPI 검색 결과 목록. 지도에 있는 명소와 이름이 같으면 그 명소로 담는다 */
export default function PlaceResults({ places, onSelect, korean }: Props) {
  const { t, attractions, placeType } = useI18n();
  // 고른 언어 이름과 한국어 이름 둘 다로 맞춰 봄
  const byName = useMemo(() => new Map(attractions.flatMap((a) => [a.name, a.ko?.name ?? a.name].map((n) => [key(n), a] as const))), [attractions]);
  const { has, toggle, items } = useBucket();
  const { confirmUnlock } = useRouteSelection();

  return (
    <>
      {korean && t("search.koreanResults") && <p className="px-3 py-1 text-[11px] font-bold text-[#8a5300]">{t("search.koreanResults")}</p>}
      <ul aria-label={t("search.moreResults")}>
        {places.map((p) => {
          const same = namesOf(p.name).map((n) => byName.get(key(n))).find(Boolean);
          const id = same?.id ?? p.id;
          const added = has(id);
          const full = !added && items.length >= BUCKET_MAX;
          const info = (
            <>
              <span className="block truncate text-[15px] font-semibold text-[#3b2a1e]">{p.name}</span>
              <span className="block truncate text-xs text-[#4a3426]/60">
                {same ? t("search.onMap") : placeType(p.type)} · {p.address.replace(/^부산광역시\s*/, "")}
              </span>
            </>
          );
          return (
            <li key={p.id} className="flex items-center gap-2 px-3 py-2">
              {same ? (
                <button type="button" onClick={() => onSelect(same)} className="min-w-0 flex-1 text-left">
                  {info}
                </button>
              ) : (
                <a href={kakaoPlaceUrl(p)} target="_blank" rel="noreferrer" title={t("card.kakao")} className="min-w-0 flex-1">
                  {info}
                </a>
              )}
              <button
                type="button"
                disabled={full}
                aria-pressed={added}
                aria-label={t(added ? "bucket.removeItem" : "bucket.addItem", { name: p.name })}
                onClick={() => {
                  // 추천 루트로 담은 곳은 명소 카드와 같이 확인을 받고 루트째 뺌
                  if (added && confirmUnlock(id, same?.name ?? p.name) !== "free") return;
                  toggle(id, same ? undefined : p);
                }}
                className={`shrink-0 rounded-full border-2 border-[#4a3426] px-2.5 py-1 text-xs font-extrabold text-[#3b2a1e] disabled:opacity-40 ${
                  added ? "bg-[#ffd166]" : "bg-white"
                }`}
              >
                {added ? t("bucket.addedShort") : t("bucket.addShort")}
              </button>
            </li>
          );
        })}
      </ul>
      {items.length >= BUCKET_MAX && <p className="px-3 py-1 text-xs text-[#e85d5d]">{t("bucket.full", { n: BUCKET_MAX })}</p>}
      <p className="px-3 pt-1 text-[11px] text-[#4a3426]/50">{t("search.source")}</p>
    </>
  );
}
