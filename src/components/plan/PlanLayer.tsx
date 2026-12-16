import type { DayPlan, Stop } from "@/lib/itinerary";
import type { Origin } from "@/lib/planData";
import { useI18n } from "@/i18n/I18nProvider";
import type { Localizer } from "@/i18n/localizer";

/** 빨강은 휴무 표시 색이라 쓰지 않음 */
export const DAY_COLORS = ["#1660d4", "#1f8a4c", "#8a3fc0", "#d97706", "#0e7c86", "#b03a72", "#5a6b1f", "#7a4b2a"];
export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length];

/** 그날 출발·도착 숙소 (구·군 중심). 숙소 하나면 날마다 같음 */
export type DayEnds = { start: Origin | null; end: Origin | null };

type Props = {
  days: DayPlan[];
  /** days 와 같은 길이 */
  ends: DayEnds[];
  /** 패널에서 고른 날. 나머지 날은 흐리게 */
  active: number | null;
  u: number;
  /** 시작 날짜 기준 휴무(일 수 있는) 방문지 id → 번호 원에 빨간 고리 */
  closedIds?: Set<string>;
  /** 보고서: 동선을 그날 방문지끼리만 잇고(숙소 출발·복귀 선 없음) 숙소 아이콘은 작게 */
  stopsOnly?: boolean;
};

/** "1~2박, 4박" 처럼 연속한 밤을 묶음 */
function nightLabel(nights: number[], t: Localizer["t"]) {
  const parts: string[] = [];
  for (let i = 0; i < nights.length; ) {
    let j = i;
    while (j + 1 < nights.length && nights[j + 1] === nights[j] + 1) j++;
    parts.push(i === j ? t("plan.night", { n: nights[i] }) : t("plan.nightRange", { from: nights[i], to: nights[j] }));
    i = j + 1;
  }
  return parts.join(", ");
}

/** 지도에 그릴 숙소: 구·군마다 하나, 숙소가 여러 곳이면 이름표에 밤 범위 */
function lodgings(ends: DayEnds[], { t, origin }: Localizer) {
  const map = new Map<string, { o: Origin; nights: number[] }>();
  const put = (o: Origin | null, night?: number) => {
    if (!o) return;
    const e = map.get(o.id) ?? { o, nights: [] };
    if (night !== undefined) e.nights.push(night);
    map.set(o.id, e);
  };
  ends.forEach((e, d) => {
    put(e.start);
    put(e.end, d < ends.length - 1 ? d + 1 : undefined); // Day d 도착 = d+1 박 (마지막 날 도착은 밤 아님)
  });
  const list = [...map.values()];
  return list.map(({ o, nights }) => ({ o, label: list.length > 1 && nights.length ? `${origin(o)!.name} · ${nightLabel(nights, t)}` : origin(o)!.name }));
}

/** 지도 위 날짜별 동선(직선, 날마다 다른 색)과 방문 순서 번호 */
export default function PlanLayer({ days, ends, active, u, closedIds, stopsOnly }: Props) {
  const i18n = useI18n();
  const k = stopsOnly ? 0.65 : 1; // 숙소 아이콘 배율
  // 고른 날을 맨 위에 그림
  const order = days.map((_, d) => d).sort((a, b) => Number(a === active) - Number(b === active));
  return (
    <g pointerEvents="none" aria-hidden="true">
      {/* 숙소는 동선 아래에 (근처 방문지 번호를 가리지 않게) */}
      {days.length > 0 &&
        lodgings(ends, i18n).map(({ o, label }) => (
          <g key={o.id}>
            <circle cx={o.x} cy={o.y} r={15 * k * u} fill="#fffaf0" stroke="#4a3426" strokeWidth={3 * k * u} />
            <text x={o.x} y={o.y} dy="0.36em" textAnchor="middle" fontSize={16 * k * u}>
              🏨
            </text>
            <text
              x={o.x}
              y={o.y - (15 * k + 7) * u}
              textAnchor="middle"
              fontSize={12 * u}
              fontWeight={800}
              fill="#4a3426"
              stroke="#fffaf0"
              strokeWidth={4 * u}
              paintOrder="stroke"
            >
              {label}
            </text>
          </g>
        ))}
      {order.map((d) => {
        const day = days[d];
        const color = dayColor(d);
        const { start, end } = ends[d] ?? { start: null, end: null };
        // 걷기 루트는 걷는 방향대로 루트 경로를 따라 그림
        const walkPts = (s: Stop) => {
          const pts = s.walk!.path.map(([x, y]) => ({ x, y }));
          return s.walk!.reversed ? pts.reverse() : pts;
        };
        const path = [...(start && !stopsOnly ? [start] : []), ...day.stops.flatMap((s) => (s.walk ? walkPts(s) : [s])), ...(end && !stopsOnly ? [end] : [])];
        return (
          <g key={d} opacity={active === null || active === d ? 1 : 0.3}>
            {path.length > 1 && (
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
            )}
            {day.stops.map((s, i) => {
              // 번호 원은 들어가는 곳(걷기 루트면 걷기 시작하는 곳)에
              const { x, y } = s.walk ? (s.walk.reversed ? s.walk.end : s.walk.start) : s;
              const closed = s.walk ? s.walk.members.some((m) => closedIds?.has(m.id)) : closedIds?.has(s.id);
              return (
                <g key={s.id}>
                  {s.walk?.members.map((m) => <circle key={m.id} cx={m.x} cy={m.y} r={4.5 * u} fill="#fff" stroke={color} strokeWidth={2.5 * u} />)}
                  {closed && <circle cx={x} cy={y} r={15 * u} fill="#fff" stroke="#d64545" strokeWidth={3.5 * u} />}
                  <circle cx={x} cy={y} r={11 * u} fill={color} stroke="#fff" strokeWidth={2 * u} />
                  <text x={x} y={y} dy="0.36em" textAnchor="middle" fontSize={12 * u} fontWeight={800} fill="#fff">
                    {s.walk ? "🥾" : i + 1}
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
