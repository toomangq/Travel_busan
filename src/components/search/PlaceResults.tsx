"use client";

import { ATTRACTIONS } from "@/data/attractions";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import { kakaoPlaceUrl } from "@/lib/kakaoLink";
import type { Attraction } from "@/types/attraction";
import type { Place } from "@/types/place";
import { useBucket } from "../bucket/BucketContext";
import { useRouteSelection } from "../routes/useRouteSelection";

const key = (name: string) => name.replace(/\s+/g, "").toLowerCase();
const BY_NAME = new Map(ATTRACTIONS.map((a) => [key(a.name), a]));

type Props = {
  places: Place[];
  /** 지도에 이미 있는 명소를 눌렀을 때 */
  onSelect: (a: Attraction) => void;
};

/** TourAPI 검색 결과 목록. 지도에 있는 명소와 이름이 같으면 그 명소로 담는다 */
export default function PlaceResults({ places, onSelect }: Props) {
  const { has, toggle, items } = useBucket();
  const { confirmUnlock } = useRouteSelection();

  return (
    <>
      <ul aria-label="더 찾아본 결과">
        {places.map((p) => {
          const same = BY_NAME.get(key(p.name));
          const id = same?.id ?? p.id;
          const added = has(id);
          const full = !added && items.length >= BUCKET_MAX;
          const info = (
            <>
              <span className="block truncate text-[15px] font-semibold text-[#3b2a1e]">{p.name}</span>
              <span className="block truncate text-xs text-[#4a3426]/60">
                {same ? "지도에 있는 명소" : p.type} · {p.address.replace(/^부산광역시\s*/, "")}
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
                <a href={kakaoPlaceUrl(p)} target="_blank" rel="noreferrer" title="카카오맵에서 보기" className="min-w-0 flex-1">
                  {info}
                </a>
              )}
              <button
                type="button"
                disabled={full}
                aria-pressed={added}
                aria-label={`${p.name} ${added ? "빼기" : "담기"}`}
                onClick={() => {
                  // 추천 루트로 담은 곳은 명소 카드와 같이 확인을 받고 루트째 뺌
                  if (added && confirmUnlock(id, same?.name ?? p.name) !== "free") return;
                  toggle(id, same ? undefined : p);
                }}
                className={`shrink-0 rounded-full border-2 border-[#4a3426] px-2.5 py-1 text-xs font-extrabold text-[#3b2a1e] disabled:opacity-40 ${
                  added ? "bg-[#ffd166]" : "bg-white"
                }`}
              >
                {added ? "✓ 담음" : "담기"}
              </button>
            </li>
          );
        })}
      </ul>
      {items.length >= BUCKET_MAX && <p className="px-3 py-1 text-xs text-[#e85d5d]">최대 {BUCKET_MAX}곳까지 담을 수 있어요</p>}
      <p className="px-3 pt-1 text-[11px] text-[#4a3426]/50">자료: 한국관광공사 · 이름을 누르면 위치를 볼 수 있어요</p>
    </>
  );
}
