import type { DayPlan } from "@/lib/itinerary";
import type { Origin } from "@/lib/planData";

export const DAY_COLORS = ["#d64545", "#1660d4", "#1f8a4c", "#8a3fc0", "#d97706", "#0e7c86", "#b03a72", "#5a6b1f"];
export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length];

type Props = {
  days: DayPlan[];
  /** 숙소(구·군 중심). 있으면 날마다 여기서 출발해 돌아옴 */
  origin: Origin | null;
  /** 패널에서 고른 날. 나머지 날은 흐리게 */
  active: number | null;
  u: number;
};

/** 지도 위 날짜별 동선(직선, 날마다 다른 색)과 방문 순서 번호 */
export default function PlanLayer({ days, origin, active, u }: Props) {
  // 고른 날을 맨 위에 그림
  const order = days.map((_, d) => d).sort((a, b) => Number(a === active) - Number(b === active));
  return (
    <g pointerEvents="none" aria-hidden="true">
      {/* 숙소는 동선 아래에 (근처 방문지 번호를 가리지 않게) */}
      {origin && days.length > 0 && (
        <g>
          <circle cx={origin.x} cy={origin.y} r={15 * u} fill="#fffaf0" stroke="#4a3426" strokeWidth={3 * u} />
          <text x={origin.x} y={origin.y} dy="0.36em" textAnchor="middle" fontSize={16 * u}>
            🏨
          </text>
          <text
            x={origin.x}
            y={origin.y - 22 * u}
            textAnchor="middle"
            fontSize={12 * u}
            fontWeight={800}
            fill="#4a3426"
            stroke="#fffaf0"
            strokeWidth={4 * u}
            paintOrder="stroke"
          >
            {origin.name}
          </text>
        </g>
      )}
      {order.map((d) => {
        const day = days[d];
        const color = dayColor(d);
        const path = origin ? [origin, ...day.stops, origin] : day.stops;
        return (
          <g key={d} opacity={active === null || active === d ? 1 : 0.3}>
            <polyline
              points={path.map((s) => `${s.x},${s.y}`).join(" ")}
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
