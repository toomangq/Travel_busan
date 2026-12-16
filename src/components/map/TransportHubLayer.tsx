"use client";

import { memo } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { HUB_ART_MAX_ZOOM, TRANSPORT_HUBS, type HubKind } from "@/data/transportHubs";

const INK = "#4a3426";
const HUB_COLOR = "#2f7fd6";
/** 그림 가로 크기(화면 px) */
const ART_PX = 44;
/** 그림은 가로 100 × 세로 70 칸의 로컬 좌표로 그림 */
const ART_W = 100;

/** 역: 아치 지붕 역사 + 시계 + 달리는 KTX */
function StationArt() {
  return (
    <g>
      <ellipse cx="50" cy="66" rx="46" ry="4" fill="#2d6f96" opacity="0.25" />
      {/* 승강장·선로 */}
      <rect x="2" y="55" width="96" height="9" rx="2" fill="#d9cfc0" stroke={INK} strokeWidth="2" />
      <path d="M4 60h92" stroke={INK} strokeWidth="1.4" strokeDasharray="3 3" opacity="0.6" />
      {/* 역사 */}
      <rect x="22" y="26" width="56" height="30" fill="#fff6e3" stroke={INK} strokeWidth="2.4" />
      <path d="M16 28 Q50 2 84 28 Z" fill="#e85d5d" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="50" cy="22" r="6.5" fill="#fff" stroke={INK} strokeWidth="2" />
      <path d="M50 22v-4M50 22l3 2" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M30 56V40q5-8 10 0v16zM60 56V40q5-8 10 0v16z" fill="#8fd5f2" stroke={INK} strokeWidth="1.8" />
      {/* KTX */}
      <g className="hub-train">
        <path d="M-2 62 H22 Q30 62 34 57 L34 52 Q30 49 22 49 H-2 Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M0 55h24" stroke="#2f7fd6" strokeWidth="3" />
        <path d="M24 51.5h4l3 3.4h-7z" fill="#8fd5f2" stroke={INK} strokeWidth="1.2" />
        <circle cx="6" cy="62" r="2" fill={INK} />
        <circle cx="18" cy="62" r="2" fill={INK} />
      </g>
    </g>
  );
}

/** 공항: 관제탑 + 터미널 + 활주로 + 날아가는 비행기 */
function AirportArt() {
  return (
    <g>
      <ellipse cx="50" cy="66" rx="46" ry="4" fill="#2d6f96" opacity="0.25" />
      {/* 활주로 */}
      <rect x="2" y="56" width="96" height="9" rx="2" fill="#6b6f78" stroke={INK} strokeWidth="2" />
      <path d="M8 60.5h84" stroke="#fff" strokeWidth="1.6" strokeDasharray="6 5" />
      {/* 터미널 */}
      <path d="M10 56V42h46l6 6v8z" fill="#fff6e3" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M14 48h40" stroke="#8fd5f2" strokeWidth="5" />
      <path d="M14 48h40" stroke={INK} strokeWidth="1" opacity="0.5" />
      {/* 관제탑 */}
      <path d="M72 56l3-26h6l3 26z" fill="#fff6e3" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M69 30h18l-3-9H72z" fill="#8fd5f2" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M78 21v-7" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <circle className="hub-blink" cx="78" cy="13" r="2.4" fill="#e85d5d" />
      {/* 비행기 */}
      <g className="hub-plane">
        <path d="M0 0 L18 -3 L24 -9 L28 -9 L25 -2 L36 -1 Q40 0 36 1 L25 2 L28 9 L24 9 L18 3 L0 1 Q-3 0 0 0Z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M2 0h14" stroke="#2f7fd6" strokeWidth="1.6" />
      </g>
    </g>
  );
}

/** 버스터미널: 차양 건물 + 오가는 버스 */
function BusArt() {
  return (
    <g>
      <ellipse cx="50" cy="66" rx="46" ry="4" fill="#2d6f96" opacity="0.25" />
      <rect x="2" y="56" width="96" height="9" rx="2" fill="#6b6f78" stroke={INK} strokeWidth="2" />
      <path d="M8 60.5h84" stroke="#fff" strokeWidth="1.6" strokeDasharray="6 5" />
      {/* 건물 */}
      <rect x="14" y="30" width="72" height="26" fill="#fff6e3" stroke={INK} strokeWidth="2.4" />
      <path d="M8 32h84l-6-12H14z" fill="#f3a86b" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M22 32v-12M34 32v-12M46 32v-12M58 32v-12M70 32v-12" stroke={INK} strokeWidth="1" opacity="0.35" />
      <rect x="36" y="23" width="28" height="7" rx="2" fill="#fff" stroke={INK} strokeWidth="1.8" />
      <text x="50" y="29" textAnchor="middle" fontSize="6" fontWeight="800" fill={INK}>BUS</text>
      <path d="M20 56V40h12v16zM44 56V40h12v16zM68 56V40h12v16z" fill="#8fd5f2" stroke={INK} strokeWidth="1.8" />
      {/* 버스 */}
      <g className="hub-bus">
        <rect x="0" y="45" width="30" height="14" rx="3" fill="#2f7fd6" stroke={INK} strokeWidth="2" />
        <path d="M3 48h6v5H3zM11 48h6v5h-6zM19 48h6v5h-6z" fill="#fff" stroke={INK} strokeWidth="1" />
        <circle cx="7" cy="59.5" r="3" fill={INK} />
        <circle cx="23" cy="59.5" r="3" fill={INK} />
      </g>
    </g>
  );
}

const ART: Record<HubKind, () => React.JSX.Element> = { station: StationArt, airport: AirportArt, bus: BusArt };
const ICON: Record<HubKind, string> = { station: "🚄", airport: "✈", bus: "🚌" };

type Props = { u: number; zoom: number };

/**
 * 부산역·부전역·김해공항·버스터미널 표시. 카드 없이 지도에만 보임.
 * 축소 상태(x5 미만): 일러스트 + 이름표 / 확대(x5 이상): 그림은 사라지고 다른 명소처럼 점 + 이름표
 */
function TransportHubLayer({ u, zoom }: Props) {
  const { hub } = useI18n();
  const artOpacity = Math.min(1, Math.max(0, (HUB_ART_MAX_ZOOM - zoom) / 0.5));
  const placeOpacity = 1 - artOpacity;
  const s = (ART_PX * u) / ART_W;

  return (
    <g pointerEvents="none" aria-hidden="true">
      {TRANSPORT_HUBS.map((h) => {
        const Art = ART[h.kind];
        const r = 11 * u;
        return (
          <g key={h.id}>
            {artOpacity > 0 && (
              <g style={{ opacity: artOpacity }}>
                {/* 그림 아래 가운데가 위치. 이름표는 그 아래 */}
                <g transform={`translate(${h.x - 50 * s} ${h.y - 66 * s}) scale(${s})`}>
                  <Art />
                </g>
                <text
                  x={h.labelSide === "right" ? h.x + (ART_PX / 2 + 4) * u : h.x}
                  y={h.labelSide === "right" ? h.y - (ART_PX / 5) * u : h.y + 7 * u}
                  dy={h.labelSide === "right" ? "0.35em" : "0.8em"}
                  textAnchor={h.labelSide === "right" ? "start" : "middle"}
                  fontSize={13 * u}
                  fontWeight={800}
                  fill={HUB_COLOR}
                  stroke="#fffaf0"
                  strokeWidth={4 * u}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {hub(h.id, h.name)}
                </text>
              </g>
            )}
            {placeOpacity > 0 && (
              <g style={{ opacity: placeOpacity }}>
                <circle cx={h.x} cy={h.y} r={r} fill={HUB_COLOR} stroke="#fff" strokeWidth={2 * u} style={{ filter: "drop-shadow(0 1px 1px rgba(60,40,20,.45))" }} />
                <text x={h.x} y={h.y} dy="0.36em" textAnchor="middle" fontSize={r * 1.15} fill="#fff">
                  {ICON[h.kind]}
                </text>
                <text
                  x={h.x + r + 3 * u}
                  y={h.y}
                  dy="0.35em"
                  fontSize={14 * u}
                  fontWeight={600}
                  fill="#3b2a1e"
                  stroke="#fffaf0"
                  strokeWidth={3.8 * u}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {hub(h.id, h.name)}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export default memo(TransportHubLayer);
