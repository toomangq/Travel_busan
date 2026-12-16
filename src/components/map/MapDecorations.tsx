import { useI18n } from "@/i18n/I18nProvider";

/**
 * 지도를 "애니메이션 풍"으로 꾸미는 장식 요소들.
 * 좌표는 모두 지도 viewBox(1600 x 1446) 기준입니다.
 */

const MOUNTAINS: { x: number; y: number; s: number }[] = [
  { x: 750, y: 360, s: 1.5 },
  { x: 700, y: 290, s: 1.0 },
  { x: 800, y: 420, s: 0.9 },
  { x: 1139, y: 97, s: 1.3 },
  { x: 552, y: 982, s: 1.2 },
  { x: 632, y: 689, s: 1.2 },
  { x: 1155, y: 622, s: 1.2 },
  { x: 1297, y: 310, s: 0.9 },
  { x: 1373, y: 115, s: 0.9 },
  { x: 330, y: 960, s: 0.7 },
  { x: 1486, y: 221, s: 0.7 },
  { x: 752, y: 1230, s: 0.9 },
];

const TREES: [number, number][] = [
  [690, 400], [820, 330], [600, 720], [670, 650], [520, 1010], [590, 950],
  [1110, 650], [1200, 600], [1180, 130], [1100, 70], [1330, 300], [730, 1250],
  [1290, 420], [1080, 360], [900, 810], [1250, 210],
];

const WAVES: [number, number][] = [
  [1180, 1000], [1320, 900], [1450, 780], [1500, 560], [1250, 1150], [1420, 1080],
  [1050, 1250], [1180, 1330], [1380, 1250], [1530, 980], [900, 1380], [700, 1400],
  [1520, 380], [1000, 1120], [1300, 700], [130, 1290], [380, 1410], [1560, 1350],
];

const BOATS: { x: number; y: number; flip?: boolean; delay: number }[] = [
  { x: 1240, y: 960, delay: 0 },
  { x: 1050, y: 1180, flip: true, delay: 1.2 },
  { x: 1500, y: 720, delay: 0.6 },
  { x: 880, y: 1320, flip: true, delay: 1.8 },
];

const CLOUDS: { x: number; y: number; s: number; dur: number; delay: number }[] = [
  { x: 200, y: 140, s: 1.2, dur: 90, delay: 0 },
  { x: 900, y: 520, s: 0.9, dur: 110, delay: -40 },
  { x: 500, y: 1150, s: 1.0, dur: 100, delay: -70 },
  { x: 1250, y: 260, s: 0.8, dur: 120, delay: -20 },
];

function Mountain({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="2" rx="40" ry="7" fill="#5e9c4a" opacity="0.35" />
      <path d="M-38 0 L-10 -46 L4 -26 L14 -40 L40 0 Z" fill="#6fbf5a" stroke="#3f6e33" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-10 -46 L-18 -33 L-12 -30 L-6 -36 L0 -32 L4 -26 Z" fill="#fffaf0" />
      <path d="M14 -40 L9 -32 L14 -29 L19 -33 Z" fill="#fffaf0" />
      <path d="M-10 -46 L-2 0" stroke="#4f9541" strokeWidth="2" opacity="0.5" />
    </g>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-2" y="-4" width="4" height="9" rx="1" fill="#8a5a3b" />
      <circle cx="0" cy="-10" r="9" fill="#4fae4f" stroke="#2f7a35" strokeWidth="2" />
      <circle cx="-3" cy="-13" r="3" fill="#8fdc7d" />
    </g>
  );
}

function Wave({ x, y, i }: { x: number; y: number; i: number }) {
  return (
    <path
      className="map-wave"
      style={{ animationDelay: `${(i % 6) * 0.5}s` }}
      d={`M${x - 18} ${y} q 6 -7 12 0 t 12 0 t 12 0`}
      fill="none"
      stroke="#ffffff"
      strokeWidth="3"
      strokeLinecap="round"
      opacity="0.8"
    />
  );
}

function Boat({ x, y, flip, delay }: { x: number; y: number; flip?: boolean; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <g className="map-bob" style={{ animationDelay: `${delay}s` }}>
        <path d="M-22 0 L22 0 L15 10 L-15 10 Z" fill="#e85d5d" stroke="#5a2b2b" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="-1.5" y="-30" width="3" height="30" fill="#5a2b2b" />
        <path d="M2 -28 L20 -4 L2 -4 Z" fill="#fffaf0" stroke="#5a2b2b" strokeWidth="2" strokeLinejoin="round" />
        <path d="M-2 -24 L-16 -4 L-2 -4 Z" fill="#ffd166" stroke="#5a2b2b" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </g>
  );
}

function Cloud({ x, y, s, dur, delay }: { x: number; y: number; s: number; dur: number; delay: number }) {
  return (
    <g className="map-cloud" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`} opacity="0.85">
        <path
          d="M-60 10 a22 22 0 0 1 20 -28 a30 30 0 0 1 52 -6 a24 24 0 0 1 40 14 a18 18 0 0 1 2 30 Z"
          fill="#ffffff"
          stroke="#cfe6f5"
          strokeWidth="3"
        />
      </g>
    </g>
  );
}

function Seagull({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g className="map-gull" style={{ animationDelay: `${delay}s` }}>
      <path
        transform={`translate(${x} ${y})`}
        d="M-12 0 q6 -8 12 0 q6 -8 12 0"
        fill="none"
        stroke="#33506b"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  );
}

type BridgeStyle = "suspension" | "cable" | "girder";

type BridgeProps = {
  name: string;
  /** 양 끝점 (지도 좌표) */
  from: [number, number];
  to: [number, number];
  style: BridgeStyle;
  /** 케이블 색 */
  accent: string;
  /** 두께 배율(상판·그림자·교각 높이, 기본 1) — 좁은 물길을 건너는 짧은 다리는 줄여서 맞춤 */
  size?: number;
};

/** 다리 일러스트: 양 끝점을 받아 그 사이에 다리를 그림 */
function Bridge({ name, from, to, style, accent, size = 1 }: BridgeProps) {
  const { bridge } = useI18n();
  const [x1, y1] = from;
  const [x2, y2] = to;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const h = len / 2;
  // 주탑 위치 (가운데에서 양쪽으로)
  const t = len * 0.18;
  const tower = style === "cable" ? Math.max(22, len * 0.3) : Math.max(14, len * 0.17);
  const deck = `M${-h} 0 L${h} 0`;
  const piers = Math.max(2, Math.round(len / 28));
  return (
    <g transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${angle}) scale(1 ${size})`} aria-label={bridge(name)}>
      {/* 물에 비친 그림자 */}
      <path d={`M${-h} 5 L${h} 5`} stroke="#2d6f96" strokeWidth="5" strokeLinecap="round" opacity="0.25" />
      {/* 교각 */}
      {Array.from({ length: piers + 1 }, (_, i) => (
        <rect key={i} x={-h + (len * i) / piers - 1.5} y={0} width={3} height={6} fill="#4a3426" />
      ))}
      {/* 현수교: 주탑 사이를 잇는 늘어진 케이블 */}
      {style === "suspension" && (
        <path
          d={`M${-h} -2 Q${-(h + t) / 2} -6 ${-t} ${-tower} Q0 -3 ${t} ${-tower} Q${(h + t) / 2} -6 ${h} -2`}
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
        />
      )}
      {/* 사장교: 주탑에서 상판으로 부채꼴 케이블 */}
      {style === "cable" &&
        [-t, t].map((tx) => (
          <g key={tx} stroke={accent} strokeWidth="1.8">
            {[0.3, 0.6, 0.9].map((k) => (
              <g key={k}>
                <path d={`M${tx} ${-tower + 3} L${tx - t * k} 0`} />
                <path d={`M${tx} ${-tower + 3} L${tx + t * k} 0`} />
              </g>
            ))}
          </g>
        ))}
      {style !== "girder" &&
        [-t, t].map((tx) => (
          <rect key={tx} x={tx - 2.5} y={-tower} width={5} height={tower + 2} rx={1} fill="#4a3426" />
        ))}
      {/* 상판 */}
      <path d={deck} stroke="#4a3426" strokeWidth="7" strokeLinecap="round" />
      <path d={deck} stroke="#e9eef5" strokeWidth="4" strokeLinecap="round" />
      {/* 거더교: 상판 위 가로등 불빛 */}
      {style === "girder" && (
        <path d={`M${-h + 4} 0 L${h - 4} 0`} stroke={accent} strokeWidth="1.6" strokeDasharray="2 5" strokeLinecap="round" />
      )}
    </g>
  );
}

/** 원본 지도(2025 부산관광지도)에 그려진 위치 기준 */
const BRIDGES: BridgeProps[] = [
  { name: "광안대교", from: [1010, 985], to: [1120, 839], style: "suspension", accent: "#f08a5d" },
  { name: "부산항대교", from: [757, 1119], to: [807, 1052], style: "cable", accent: "#5b74d6" },
  // 남항대교: 카카오맵 기준 서쪽 끝 = 윈덤그랜드 북쪽(암남동), 동쪽 끝 = 흰여울문화마을 북쪽(영도 남항동 수변공원)
  { name: "남항대교", from: [631, 1183], to: [665, 1173], style: "girder", accent: "#ffd166", size: 0.55 },
];

export function SeaDecorations() {
  return (
    <g aria-hidden="true">
      {WAVES.map(([x, y], i) => (
        <Wave key={i} x={x} y={y} i={i} />
      ))}
      {BOATS.map((b, i) => (
        <Boat key={i} {...b} />
      ))}
    </g>
  );
}

export function LandDecorations() {
  return (
    <g aria-hidden="true">
      {TREES.map(([x, y], i) => (
        <Tree key={i} x={x} y={y} />
      ))}
      {MOUNTAINS.map((m, i) => (
        <Mountain key={i} {...m} />
      ))}
      {BRIDGES.map((b) => (
        <Bridge key={b.name} {...b} />
      ))}
    </g>
  );
}

export function SkyDecorations() {
  return (
    <g aria-hidden="true" style={{ pointerEvents: "none" }}>
      {CLOUDS.map((c, i) => (
        <Cloud key={i} {...c} />
      ))}
      <Seagull x={1300} y={820} delay={0} />
      <Seagull x={1330} y={800} delay={0.4} />
      <Seagull x={980} y={1060} delay={0.8} />
    </g>
  );
}

/** 나침반 */
export function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <circle r="44" fill="#fffaf0" stroke="#4a3426" strokeWidth="4" />
      <path d="M0 -36 L10 0 L0 36 L-10 0 Z" fill="#e9eef5" stroke="#4a3426" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M0 -36 L10 0 L-10 0 Z" fill="#e85d5d" stroke="#4a3426" strokeWidth="2.5" strokeLinejoin="round" />
      <text y="-50" textAnchor="middle" fontSize="22" fontWeight="700" fill="#4a3426">
        N
      </text>
    </g>
  );
}
