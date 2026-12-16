"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { Place } from "@/types/place";

export type PlacedPlace = Place & { x: number; y: number };

type Props = {
  places: PlacedPlace[];
  /** 화면 1px 당 지도 단위 */
  u: number;
  selectedId: string | null;
  onSelect: (p: PlacedPlace) => void;
  wasDrag: () => boolean;
  /** 이름표 표시 여부 */
  showLabels: boolean;
  badges: Map<string, string>;
};

/** 버킷리스트에 담은 '지도에 없는 곳' 핀. 몇 곳 안 되므로 확대 단계와 상관없이 항상 보여줌 */
export default function PlaceLayer({ places, u, selectedId, onSelect, wasDrag, showLabels, badges }: Props) {
  const { t } = useI18n();
  return (
    <g>
      {places.map((p) => {
        const selected = p.id === selectedId;
        const s = (selected ? 1.3 : 1) * u; // 화면에서 일정한 크기 유지
        return (
          <g
            key={p.id}
            data-marker
            role="button"
            tabIndex={0}
            aria-label={t("card.placeMarker", { name: p.name })}
            className="cursor-pointer outline-none"
            onClick={() => {
              if (!wasDrag()) onSelect(p);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(p);
              }
            }}
          >
            <circle cx={p.x} cy={p.y - 16 * s} r={20 * u} fill="transparent" />
            {/* 끝이 위치를 가리키는 물방울 모양 핀 */}
            <path
              transform={`translate(${p.x} ${p.y}) scale(${s})`}
              d="M0 0C-3-7-11-12-11-19a11 11 0 1 1 22 0C11-12 3-7 0 0Z"
              fill="#e85d5d"
              stroke="#ffffff"
              strokeWidth={2}
              style={{ filter: "drop-shadow(0 1px 1px rgba(60,40,20,.45))" }}
            />
            <text x={p.x} y={p.y - 19 * s} dy="0.36em" textAnchor="middle" fontSize={11 * s} fontWeight={800} fill="#fff" pointerEvents="none">
              {badges.get(p.id)}
            </text>
            {(showLabels || selected) && (
              <text
                x={p.x}
                y={p.y + 11 * u}
                textAnchor="middle"
                fontSize={13 * u}
                fontWeight={700}
                fill="#3b2a1e"
                stroke="#fffaf0"
                strokeWidth={3.8 * u}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {p.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
