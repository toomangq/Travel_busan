"use client";

import type { Route } from "@/data/routes";
import { useI18n } from "@/i18n/I18nProvider";
import { textWidth } from "@/lib/textWidth";

type Props = {
  routes: Route[];
  /** 화면 1px 당 지도 단위 (선·글자를 화면에서 일정한 굵기로) */
  u: number;
  activeId: string | null;
  onSelect: (r: Route) => void;
  wasDrag: () => boolean;
};

/** 체크한 추천 루트를 지도 위에 경로선 + 출발·도착 표시로 그림 */
export default function RouteLayer({ routes, u, activeId, onSelect, wasDrag }: Props) {
  const { t, routeById } = useI18n();
  return (
    <g aria-label={t("route.paths")}>
      {routes.map((original) => {
        const r = routeById.get(original.id) ?? original;
        const d = `M${r.path.map(([x, y]) => `${x} ${y}`).join(" L")}`;
        const active = r.id === activeId;
        const [sx, sy] = r.path[0];
        const [ex, ey] = r.path[r.path.length - 1];
        const open = () => !wasDrag() && onSelect(r);
        return (
          <g
            key={r.id}
            data-marker
            role="button"
            tabIndex={0}
            aria-label={t("route.pathAria", { title: r.title })}
            className="cursor-pointer outline-none"
            onClick={open}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onSelect(r);
              }
            }}
          >
            {/* 누르기 쉽게 넓은 투명 선 */}
            <path d={d} fill="none" stroke="transparent" strokeWidth={18 * u} strokeLinecap="round" strokeLinejoin="round" />
            {/* 이름 붙은 구간(예: 산복도로)은 넓은 반투명 띠로 먼저 깔아 둠 */}
            {r.sections?.map((s) => (
              <path
                key={`band-${s.label}`}
                d={sectionPath(r.path, s)}
                fill="none"
                stroke={r.color}
                strokeWidth={16 * u}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.22"
              />
            ))}
            <path d={d} fill="none" stroke="#fffaf0" strokeWidth={(active ? 9 : 7.5) * u} strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
            <path
              d={d}
              fill="none"
              stroke={r.color}
              strokeWidth={(active ? 5 : 4) * u}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${9 * u} ${6 * u}`}
            />
            {[
              { x: sx, y: sy, text: t("route.start") },
              { x: ex, y: ey, text: t("route.end") },
            ].map((p) => (
              <g key={p.text} transform={`translate(${p.x} ${p.y})`}>
                <circle r={7 * u} fill={r.color} stroke="#fffaf0" strokeWidth={2.5 * u} />
                <text
                  y={-12 * u}
                  textAnchor="middle"
                  fontSize={12 * u}
                  fontWeight={800}
                  fill={r.color}
                  stroke="#fffaf0"
                  strokeWidth={3.5 * u}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {p.text}
                </text>
              </g>
            ))}
            {r.sections?.map((s) => {
              if (!s.label) return null; // 이름표 없이 띠만
              const [lx, ly] = s.labelPos ?? (s.labelAt != null ? r.path[s.labelAt] : sectionMid(r.path, s));
              const w = (textWidth(s.label, 11.5) + 16) * u;
              const h = 20 * u;
              const x0 = lx + 10 * u;
              return (
                <g key={`label-${s.label}`}>
                  <rect x={x0} y={ly - h / 2} width={w} height={h} rx={h / 2} fill="#fffaf0" stroke={r.color} strokeWidth={1.8 * u} />
                  <text
                    x={x0 + w / 2}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={11.5 * u}
                    fontWeight={800}
                    fill={r.color}
                  >
                    {s.label}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

type Section = NonNullable<Route["sections"]>[number];

function sectionPath(path: Route["path"], s: Section) {
  return `M${path.slice(s.from, s.to + 1).map(([x, y]) => `${x} ${y}`).join(" L")}`;
}

/** 구간 길이의 한가운데 점 (이름표 자리) */
function sectionMid(path: Route["path"], s: Section): [number, number] {
  const pts = path.slice(s.from, s.to + 1);
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let half = seg.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < seg.length; i++) {
    if (half <= seg[i]) {
      const t = seg[i] ? half / seg[i] : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    half -= seg[i];
  }
  return pts[pts.length - 1];
}
