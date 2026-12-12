import type { DayPlan } from "@/lib/itinerary";

export const DAY_COLORS = ["#d64545", "#1660d4", "#1f8a4c", "#8a3fc0", "#d97706", "#0e7c86", "#b03a72", "#5a6b1f"];
export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length];

type Props = {
  days: DayPlan[];
  /** null 이면 전체 날짜 */
  active: number | null;
  u: number;
};

/** 지도 위 날짜별 동선(직선)과 방문 순서 번호 */
export default function PlanLayer({ days, active, u }: Props) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      {days.map((day, d) => {
        if (active !== null && active !== d) return null;
        const color = dayColor(d);
        return (
          <g key={d}>
            <polyline
              points={day.stops.map((s) => `${s.x},${s.y}`).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={4 * u}
              strokeDasharray={`${9 * u} ${6 * u}`}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.85}
            />
            {day.stops.map((s, i) => (
              <g key={s.id}>
                <circle cx={s.x} cy={s.y} r={11 * u} fill={color} stroke="#fff" strokeWidth={2 * u} />
                <text x={s.x} y={s.y} dy="0.36em" textAnchor="middle" fontSize={12 * u} fontWeight={800} fill="#fff">
                  {i + 1}
                </text>
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
}
