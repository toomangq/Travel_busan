"use client";

import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { latLngToMap } from "@/lib/mapProjection";
import { CAT_STYLE, MAX_KM, loadFood, type Food } from "./NearbyFood";

export type PlacedFood = Food & { x: number; y: number };

/** 맛집을 둘러싸는 기준: 버킷리스트에 담은 곳 (지도 좌표 + 실제 좌표) */
export type FoodAnchor = { x: number; y: number; lat?: number | null; lng?: number | null };

/** 이 값(화면 1px 당 지도 단위)보다 확대되면 맛집 마커가 나타남. 명소 마커(MARKER_U)보다 더 확대해야 보임 */
const FOOD_U = 0.6;

/** 담은 곳 500m 안의 맛집 (겹치는 곳은 한 번만) */
export function useBucketFood(anchors: FoodAnchor[]): PlacedFood[] {
  const { lang } = useI18n();
  const [all, setAll] = useState<Food[] | null>(null);
  const need = anchors.length > 0; // 담은 곳이 없으면 데이터도 받지 않음
  const retry = all ? null : anchors; // 못 받았으면 담은 곳이 바뀔 때 다시 시도
  useEffect(() => {
    if (!need) return;
    let alive = true;
    loadFood(lang).then(
      (d) => alive && setAll(d),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [lang, need, retry]);

  return useMemo(() => {
    const out = new Map<number, { food: PlacedFood; km: number }>();
    for (const a of anchors) {
      if (a.lat == null || a.lng == null) continue; // 실제 좌표가 없는 명소는 근처를 말할 수 없음
      const base = latLngToMap(a.lat, a.lng);
      for (const f of all ?? []) {
        const km = Math.hypot((f.lat - a.lat) * 111, (f.lng - a.lng) * 91);
        if (km > MAX_KM || (out.get(f.id)?.km ?? Infinity) <= km) continue;
        // 그림 지도라 환산 오차가 있어, 기준 명소 마커에서의 상대 위치로 찍음
        const p = latLngToMap(f.lat, f.lng);
        out.set(f.id, { food: { ...f, x: a.x + p.x - base.x, y: a.y + p.y - base.y }, km });
      }
    }
    return [...out.values()].map((v) => v.food);
  }, [all, anchors]);
}

const FILL = { restaurant: "#f08c2e", cafe: "#8a5a36" };

type Props = {
  foods: PlacedFood[];
  u: number;
  selectedId: number | null;
  onSelect: (f: PlacedFood) => void;
  wasDrag: () => boolean;
};

/** 맛집 마커: 동그란 명소 마커와 구분되는 작은 둥근 사각형 */
export default function FoodLayer({ foods, u, selectedId, onSelect, wasDrag }: Props) {
  const { t } = useI18n();
  const opacity = Math.min(1, Math.max(0, (FOOD_U - u) / 0.1));
  if (opacity <= 0 || !foods.length) return null;
  return (
    <g style={{ opacity }}>
      {foods.map((f) => {
        const selected = f.id === selectedId;
        const s = (selected ? 16 : 12) * u; // 화면에서 일정한 크기 유지
        return (
          <g
            key={f.id}
            data-marker
            data-food-marker
            role="button"
            tabIndex={0}
            aria-label={`${f.name} (${t(CAT_STYLE[f.cat].key)})`}
            className="cursor-pointer outline-none"
            onClick={() => {
              if (!wasDrag()) onSelect(f);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(f);
              }
            }}
          >
            {/* 터치하기 쉽게 보이지 않는 조금 넓은 영역 */}
            <circle cx={f.x} cy={f.y} r={11 * u} fill="transparent" />
            <rect
              x={f.x - s / 2}
              y={f.y - s / 2}
              width={s}
              height={s}
              rx={s * 0.3}
              fill={FILL[f.cat]}
              stroke="#ffffff"
              strokeWidth={1.3 * u}
            />
            <text x={f.x} y={f.y} dy="0.36em" textAnchor="middle" fontSize={s * 0.66} pointerEvents="none" aria-hidden="true">
              {CAT_STYLE[f.cat].icon}
            </text>
          </g>
        );
      })}
    </g>
  );
}
