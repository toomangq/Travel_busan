import { memo } from "react";
import type { Camera } from "./useMapViewport";
import { SUBWAY_LINES, SUBWAY_STATIONS, type SubwayLineId, type SubwayStation } from "@/data/busanSubway";

/** 노선 색: 원래 노선 색을 지도 바탕(크림색)에 맞게 흐리게 낮춘 색 */
export const SUBWAY_COLORS: Record<SubwayLineId, string> = {
  "1": "#e98d5c",
  "2": "#7dbb6f",
  "3": "#c9a35e",
  "4": "#80a3cc",
  donghae: "#5f8dbf",
  bgl: "#9b88c2",
};
/** 역 번호 글자 색 (노선 색보다 조금 진하게) */
const LABEL_COLORS: Record<SubwayLineId, string> = {
  "1": "#c4652f",
  "2": "#4d9440",
  "3": "#9c7630",
  "4": "#557bab",
  donghae: "#3a6699",
  bgl: "#7560a3",
};
const TRANSFER_COLOR = "#7a6553";

/**
 * 원본 관광지도 밖이라 busanSubway.ts(자동 생성)에 없는 역을 손으로 추가. 표시 방식은 다른 역과 같음(점·번호·말풍선).
 * 월내역은 실제로는 임랑보다 동쪽이라 지도를 벗어나서, 임랑해수욕장 위를 지나는 동해선 위에 둠 (대략 위치)
 */
const EXTRA_STATIONS: SubwayStation[] = [{ x: 1566, y: 42, label: "K126", name: "월내", lines: ["donghae"] }];
const ALL_STATIONS: SubwayStation[] = [...SUBWAY_STATIONS, ...EXTRA_STATIONS];

/** 이 값(화면 1px 당 지도 단위)보다 확대되면 역 점이 나타남 */
export const STATION_U = 0.85;
/** 이 값보다 확대되면 역 번호가 나타남 */
export const STATION_LABEL_U = 0.42;

/** 노선 선: 도로처럼 여리게 (도로 묶음 안에서 그림) */
export function SubwayLines({ px }: { px: (base: number, maxPx: number) => number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" aria-hidden="true">
      {SUBWAY_LINES.map((l) => (
        <path key={l.id} d={l.path} stroke={SUBWAY_COLORS[l.id]} strokeWidth={px(2.3, 3)} opacity="0.6" />
      ))}
    </g>
  );
}

type HoverFn = (s: SubwayStation | null, touch?: boolean) => void;

/** 역 점과 역 번호. 확대했을 때만 보임. 번호가 보이는 단계에서는 역에 커서를 대면(터치는 탭) 역 이름이 뜸 */
function SubwayStations({ u, onHover }: { u: number; onHover: HoverFn }) {
  const dotOpacity = Math.min(1, Math.max(0, (STATION_U - u) / 0.15));
  const labelOpacity = Math.min(1, Math.max(0, (STATION_LABEL_U - u) / 0.08));
  if (dotOpacity <= 0) return null;
  const fs = 10 * u;
  const interactive = labelOpacity > 0;
  return (
    <g aria-hidden="true" style={{ opacity: dotOpacity * 0.9 }}>
      {ALL_STATIONS.map((s) => {
        const r = (s.transfer ? 4 : 3) * u;
        const color = s.transfer ? TRANSFER_COLOR : SUBWAY_COLORS[s.lines[0]];
        return (
          <g key={`${s.label}-${s.x}`} pointerEvents="none">
            <circle cx={s.x} cy={s.y} r={r} fill="#ffffff" stroke={color} strokeWidth={(s.transfer ? 1.6 : 1.4) * u} />
            {interactive && (
              <text
                x={s.x + r + 1.5 * u}
                y={s.y}
                dy="0.35em"
                fontSize={fs}
                fontWeight={700}
                fill={s.transfer ? TRANSFER_COLOR : LABEL_COLORS[s.lines[0]]}
                stroke="#fffaf0"
                strokeWidth={2.6 * u}
                strokeLinejoin="round"
                paintOrder="stroke"
                style={{ opacity: labelOpacity }}
              >
                {s.label}
              </text>
            )}
            {interactive && (
              // 커서를 대기 쉽게 점보다 넓은 보이지 않는 영역 (점 + 번호)
              <rect
                x={s.x - 8 * u}
                y={s.y - 8 * u}
                width={(16 + s.label.length * 6) * u}
                height={16 * u}
                fill="transparent"
                pointerEvents="all"
                onPointerEnter={(e) => e.pointerType === "mouse" && onHover(s)}
                onPointerLeave={(e) => e.pointerType === "mouse" && onHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onHover(s, true);
                }}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

export default memo(SubwayStations);

/** 글자 폭 대략 계산 (한글 1em, 영문·숫자 0.6em) */
function textWidth(str: string, px: number) {
  let w = 0;
  for (const ch of str) w += /[가-힣]/.test(ch) ? px : ch === " " || ch === "·" ? px * 0.35 : px * 0.6;
  return w;
}

/** 역 이름 말풍선 (명소 마커보다 위에 그림). 화면 밖으로 나가지 않게 위치를 맞춤 */
export function StationTooltip({ s, cam, size }: { s: SubwayStation; cam: Camera; size: { w: number; h: number } }) {
  const u = cam.u;
  const title = s.name.endsWith("역") ? s.name : `${s.name}역`;
  const lines = s.lines.map((id) => ({ id, name: SUBWAY_LINES.find((l) => l.id === id)!.name }));
  const TITLE = 13;
  const SUB = 10.5;
  const GAP = 6; // 노선 이름 사이
  const linesW = lines.reduce((t, l) => t + textWidth(l.name, SUB), 0) + GAP * (lines.length - 1);
  const w = Math.max(textWidth(title, TITLE), linesW) + 18;
  const h = 40;
  const r = (s.transfer ? 4 : 3) + 4; // 역 점 위로 띄우는 거리(px)
  // 화면에 보이는 지도 범위
  const left = cam.cx - (size.w / 2) * u + 6 * u;
  const right = cam.cx + (size.w / 2) * u - 6 * u;
  const top = cam.cy - (size.h / 2) * u + 6 * u;
  const x0 = Math.max(left, Math.min(right - w * u, s.x - (w / 2) * u));
  const below = s.y - (r + 6 + h) * u < top; // 위에 자리가 없으면 역 아래에 띄움
  const y0 = below ? s.y + (r + 6) * u : s.y - (r + 6 + h) * u;
  const cx = x0 + (w / 2) * u; // 말풍선 가운데
  // 노선 이름들의 왼쪽 끝 위치 (가운데 정렬)
  const starts = lines.map((_, i) => lines.slice(0, i).reduce((t, l) => t + textWidth(l.name, SUB) + GAP, 0));
  const lx = cx - (linesW / 2) * u;
  return (
    <g pointerEvents="none" role="tooltip" style={{ filter: "drop-shadow(0 2px 3px rgba(60,40,20,.3))" }}>
      <rect x={x0} y={y0} width={w * u} height={h * u} rx={8 * u} fill="#fffaf0" stroke="#4a3426" strokeWidth={1.5 * u} />
      <path
        d={
          below
            ? `M${s.x - 5 * u} ${y0 + 0.5 * u}L${s.x} ${y0 - 6 * u}L${s.x + 5 * u} ${y0 + 0.5 * u}`
            : `M${s.x - 5 * u} ${y0 + h * u - 0.5 * u}L${s.x} ${y0 + (h + 6) * u}L${s.x + 5 * u} ${y0 + h * u - 0.5 * u}`
        }
        fill="#fffaf0"
        stroke="#4a3426"
        strokeWidth={1.5 * u}
        strokeLinejoin="round"
      />
      <text x={cx} y={y0 + 16 * u} dy="0.35em" textAnchor="middle" fontSize={TITLE * u} fontWeight={800} fill="#3b2a1e">
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={l.id} x={lx + starts[i] * u} y={y0 + 30 * u} dy="0.35em" fontSize={SUB * u} fontWeight={700} fill={LABEL_COLORS[l.id]}>
          {l.name}
        </text>
      ))}
    </g>
  );
}
