"use client";

import { memo, useMemo } from "react";
import { MAP_WIDTH } from "@/data/busanMapPaths";
import { CATEGORY_BY_ID } from "@/data/categories";
import type { Attraction } from "@/types/attraction";
import type { Camera } from "./useMapViewport";

/** 이 값(화면 1px 당 지도 단위)보다 확대되면 마커가 나타남 */
export const MARKER_U = 0.85;
/** 이 값보다 확대되면 이름표가 나타남 */
export const LABEL_U = 0.85;

const LABEL_PX = 14;
const LABEL_H_PX = 19;
/** 주요 명소 이름표: 조금 더 크고 파란색 */
const FEATURED_LABEL_PX = 15.5;
export const FEATURED_COLOR = "#1660d4";

/** 마커 반지름(화면 px). 주요 명소는 별이 들어가는 큰 원 */
const markerPx = (a: Attraction, u: number) => (a.featured ? (u < 0.4 ? 14 : 12) : u < 0.4 ? 10 : 8);

/** (cx, cy) 중심, 바깥 반지름 R 인 오각별 */
function starPoints(cx: number, cy: number, R: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? R * 0.42 : R;
    const t = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(t)).toFixed(2)},${(cy + rad * Math.sin(t)).toFixed(2)}`);
  }
  return pts.join(" ");
}

type Props = {
  attractions: Attraction[];
  cam: Camera;
  size: { w: number; h: number };
  selectedId: string | null;
  onSelect: (a: Attraction) => void;
  wasDrag: () => boolean;
  /** 확대 단계와 상관없이 마커·이름표를 항상 보여줌 (버킷리스트 모아보기) */
  alwaysShow?: boolean;
  /** 마커 오른쪽 위에 다는 작은 배지 글자 (id → 글자). 배지가 있는 곳(버킷리스트에 담은 곳)은 축소해도 마커가 보임 */
  badges?: Map<string, string>;
};

/** 글자 폭 대략 계산 (한글 1em, 영문·숫자 0.6em) */
function textWidthPx(s: string, px: number) {
  let w = 0;
  for (const ch of s) w += /[가-힣ㄱ-ㅎ卍]/.test(ch) ? px : ch === " " ? px * 0.3 : px * 0.6;
  return w;
}

type Placed = { a: Attraction; side: "right" | "left" | null };

function AttractionLayer({ attractions, cam, size, selectedId, onSelect, wasDrag, alwaysShow, badges }: Props) {
  const u = cam.u;
  const markerOpacity = alwaysShow ? 1 : Math.min(1, Math.max(0, (MARKER_U - u) / 0.12));
  const labelOpacity = alwaysShow ? 1 : Math.min(1, Math.max(0, (LABEL_U - u) / 0.12));

  // 화면 안의 마커만 그리고, 이름표는 겹치지 않게 골라서 배치
  const placed = useMemo<Placed[]>(() => {
    if (!size.w) return [];
    const hw = (size.w * u) / 2 + 40 * u;
    const hh = (size.h * u) / 2 + 20 * u;
    const visible = attractions.filter(
      (a) => (markerOpacity > 0 || badges?.has(a.id)) && Math.abs(a.x - cam.cx) < hw && Math.abs(a.y - cam.cy) < hh,
    );
    if (labelOpacity <= 0) return visible.map((a) => ({ a, side: null }));

    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    // 모든 마커 자리는 미리 차지해 이름표가 다른 마커를 가리지 않게 함
    for (const a of visible) {
      const rpx = markerPx(a, u);
      const sx = (a.x - cam.cx) / u;
      const sy = (a.y - cam.cy) / u;
      boxes.push({ x0: sx - rpx, y0: sy - rpx, x1: sx + rpx, y1: sy + rpx });
    }
    const hit = (b: (typeof boxes)[number]) =>
      boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);

    const order = [...visible].sort((p, q) => {
      if (p.id === selectedId) return -1;
      if (q.id === selectedId) return 1;
      if (!!p.featured !== !!q.featured) return p.featured ? -1 : 1; // 주요 명소 이름표를 먼저 배치
      return CATEGORY_BY_ID[p.category].priority - CATEGORY_BY_ID[q.category].priority;
    });
    const sides = new Map<string, "right" | "left" | null>();
    for (const a of order) {
      const sx = (a.x - cam.cx) / u;
      const sy = (a.y - cam.cy) / u;
      const rpx = markerPx(a, u);
      const w = textWidthPx(a.name, a.featured ? FEATURED_LABEL_PX : LABEL_PX) + 4;
      const right = { x0: sx + rpx + 2, y0: sy - LABEL_H_PX / 2, x1: sx + rpx + 2 + w, y1: sy + LABEL_H_PX / 2 };
      const left = { x0: sx - rpx - 2 - w, y0: right.y0, x1: sx - rpx - 2, y1: right.y1 };
      // 지도 오른쪽 끝을 넘는 이름표는 잘리므로 왼쪽에 둠 (임랑해수욕장 등)
      const clipped = cam.cx + right.x1 * u > MAP_WIDTH;
      if (!clipped && (a.id === selectedId || !hit(right))) {
        boxes.push(right);
        sides.set(a.id, "right");
      } else if (clipped ? a.id === selectedId || !hit(left) : !hit(left)) {
        boxes.push(left);
        sides.set(a.id, "left");
      } else sides.set(a.id, null);
    }
    return visible.map((a) => ({ a, side: sides.get(a.id) ?? null }));
  }, [attractions, cam.cx, cam.cy, u, size.w, size.h, markerOpacity, labelOpacity, selectedId, badges]);

  if (!placed.length) return null;

  return (
    <g>
      {[...placed]
        // 나중에 그릴수록 위: 선택 > 담은 곳 > 주요 명소
        .sort(
          (p, q) =>
            Number(p.a.id === selectedId) - Number(q.a.id === selectedId) ||
            Number(!!badges?.has(p.a.id)) - Number(!!badges?.has(q.a.id)) ||
            Number(!!p.a.featured) - Number(!!q.a.featured),
        )
        .map(({ a, side }) => {
        const cat = CATEGORY_BY_ID[a.category];
        const selected = a.id === selectedId;
        const r = markerPx(a, u) * u; // 화면에서 일정한 크기 유지
        const rr = selected ? r * 1.35 : r;
        const labelPx = a.featured ? FEATURED_LABEL_PX : LABEL_PX;
        return (
          <g
            key={a.id}
            data-marker
            role="button"
            tabIndex={0}
            aria-label={`${a.name} (${cat.label}${a.featured ? ", 주요 명소" : ""})`}
            className="cursor-pointer outline-none"
            style={{ opacity: badges?.has(a.id) ? 1 : markerOpacity }}
            onClick={() => {
              if (!wasDrag()) onSelect(a);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(a);
              }
            }}
          >
            {/* 터치하기 쉽게 보이지 않는 넓은 영역 */}
            <circle cx={a.x} cy={a.y} r={r * 2.2} fill="transparent" />
            {selected && (
              <circle className="map-pulse" cx={a.x} cy={a.y} r={rr * 1.8} fill={cat.color} opacity="0.3" />
            )}
            <circle
              cx={a.x}
              cy={a.y}
              r={rr}
              fill={cat.color}
              stroke="#ffffff"
              strokeWidth={(a.featured ? 2.6 : 2) * u}
              style={{ filter: "drop-shadow(0 1px 1px rgba(60,40,20,.45))" }}
            />
            {a.featured && (
              <polygon points={starPoints(a.x, a.y + rr * 0.05, rr * 0.66)} fill="#ffffff" pointerEvents="none" strokeLinejoin="round" />
            )}
            {!a.featured && u < 0.4 && (
              <text
                x={a.x}
                y={a.y}
                dy="0.36em"
                textAnchor="middle"
                fontSize={rr * 1.05}
                fontWeight={800}
                fill="#fff"
                pointerEvents="none"
              >
                {cat.icon}
              </text>
            )}
            {badges?.has(a.id) && (
              <g pointerEvents="none">
                <circle cx={a.x + rr * 0.85} cy={a.y - rr * 0.85} r={rr * 0.62} fill="#e85d5d" stroke="#ffffff" strokeWidth={1.5 * u} />
                <text
                  x={a.x + rr * 0.85}
                  y={a.y - rr * 0.85}
                  dy="0.36em"
                  textAnchor="middle"
                  fontSize={rr * 0.8}
                  fontWeight={800}
                  fill="#ffffff"
                >
                  {badges.get(a.id)}
                </text>
              </g>
            )}
            {side && labelOpacity > 0 && (
              <text
                x={side === "right" ? a.x + rr + 3 * u : a.x - rr - 3 * u}
                y={a.y}
                dy="0.35em"
                textAnchor={side === "right" ? "start" : "end"}
                fontSize={(selected ? 1.15 : 1) * labelPx * u}
                fontWeight={selected || a.featured ? 800 : 600}
                fill={a.featured ? FEATURED_COLOR : "#3b2a1e"}
                stroke="#fffaf0"
                strokeWidth={3.8 * u}
                strokeLinejoin="round"
                paintOrder="stroke"
                style={{ opacity: selected ? 1 : labelOpacity }}
              >
                {a.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export default memo(AttractionLayer);
