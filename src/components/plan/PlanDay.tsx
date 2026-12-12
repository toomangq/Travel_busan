"use client";

import type { ReactNode } from "react";
import { DAY_LIMIT, type DayPlan, type Intensity, type Leg, type Point, type Stop, type TravelMode } from "@/lib/itinerary";
import { closureCount, type DayClosures } from "@/lib/planClosures";
import { dayColor } from "./PlanLayer";
import { TRANSIT_FACTOR, type LiveLeg } from "./useLiveLegs";

/** 일정 패널 바깥 틀: 모바일은 아래에서 올라오는 시트(접으면 제목 줄만 남김), 넓은 화면은 왼쪽 패널 */
export const sheetClass = (collapsed: boolean) =>
  `absolute inset-x-0 bottom-0 z-40 flex max-h-[85dvh] flex-col rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3 pt-0 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] transition-transform duration-300 ease-out sm:inset-y-0 sm:right-auto sm:max-h-none sm:w-96 sm:translate-y-0 sm:rounded-none sm:rounded-r-3xl sm:pt-3 sm:transition-none ${
    collapsed ? "max-sm:translate-y-[calc(100%-3.625rem-env(safe-area-inset-bottom))]" : ""
  }`;

/** 모바일 시트 손잡이: 눌러서 접기·펼치기 (지도를 눌러도 같은 동작) */
export function SheetHandle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? "일정 펼치기" : "일정 접어서 지도 보기"}
      aria-expanded={!collapsed}
      className="-mx-3 flex shrink-0 justify-center pt-2 pb-1 sm:hidden"
    >
      <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[#4a3426]/35" />
    </button>
  );
}

export const duration =(m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

export type Named = Point & { name: string };

/** 그날 카카오 실시간 조회 구간: 출발 숙소 → 방문지들 → 도착 숙소 (도보·숙소 없는 구간은 null) */
export function liveLegsOf(day: DayPlan, start: Named | null, end: Named | null): LiveLeg[] {
  return [...day.stops, end].map((to, i) => {
    const from = i ? day.stops[i - 1] : start;
    const leg = i < day.stops.length ? day.legs[i] : day.back;
    return from && to && leg && !leg.walk ? { from, to } : null;
  });
}

/** live 가 있으면(고른 날) 카카오 값, 없으면 추정 */
export const travelOf = (day: DayPlan, live?: Record<number, number | null>) =>
  [...day.legs, day.back].reduce((n, leg, i) => n + (leg ? (live?.[i] ?? leg.minutes) : 0), 0);

/** live: 카카오 조회 시간(분). undefined 면 조회 전·조회 안 함, null 이면 실패 */
function LegRow({ leg, from, to, mode, live }: { leg: Leg; from: Named; to: Named; mode: TravelMode; live?: number | null }) {
  const at = (p: Named) => `${encodeURIComponent(p.name.replace(/[,/]/g, " "))},${p.lat},${p.lng}`;
  const by = leg.walk ? "walk" : mode === "car" ? "car" : "traffic";
  return (
    <li className="flex items-center justify-between gap-2 py-1 pl-8 text-xs opacity-70">
      <span>
        {leg.walk ? "🚶 도보" : mode === "car" ? "🚗 자동차" : "🚌 대중교통"} 약 {duration(live ?? leg.minutes)} ({leg.walk || live == null ? "추정" : "카카오"})
      </span>
      <a href={`https://map.kakao.com/link/by/${by}/${at(from)}/${at(to)}`} target="_blank" rel="noreferrer" className="shrink-0 underline">
        카카오맵 길찾기 ↗
      </a>
    </li>
  );
}

type Props = {
  d: number;
  day: DayPlan;
  start: Named | null;
  end: Named | null;
  mode: TravelMode;
  intensity: Intensity;
  active: boolean;
  /** 고른 날만 카카오 조회 값 */
  live?: Record<number, number | null>;
  onToggle: () => void;
  /** Day 제목 옆 (날짜·숙소 옮기는 날 표시 등) */
  badge?: ReactNode;
  /** 방문지 줄 오른쪽 편집 버튼 (자세히 편집하기) */
  stopActions?: (s: Stop, i: number) => ReactNode;
  /** 방문지가 없는 날 안내 */
  empty?: ReactNode;
  /** 시작 날짜가 있을 때 그날 공휴일·휴무 방문지 */
  closures?: DayClosures;
};

/** Day 하나: 제목(관람·이동·식사) + 숙소 출발 → 방문지 → 숙소 도착 */
export default function PlanDay({ d, day, start, end, mode, intensity, active, live, onToggle, badge, stopActions, empty, closures }: Props) {
  const travel = travelOf(day, active ? live : undefined);
  const lastFrom = day.stops.length ? day.stops[day.stops.length - 1] : start;
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-pressed={active}
        onClick={onToggle}
        className={`block w-full rounded-xl px-1 text-left text-sm font-extrabold ${active ? "bg-[#ffd166]/40" : ""}`}
        style={{ color: dayColor(d) }}
      >
        Day {d + 1}
        {badge}
        {closures?.holiday && <span className="ml-1 text-xs text-[#d64545]">🎌 {closures.holiday}</span>}
        {closureCount(closures) > 0 && (
          <span className="ml-1 rounded-full bg-[#d64545] px-1.5 py-0.5 text-[10px] text-white">휴무 {closureCount(closures)}곳</span>
        )}
        <span className="ml-2 text-xs font-semibold text-[#3b2a1e]/60">
          관람 {duration(day.stayMinutes)} · 이동 {duration(travel)} · 식사 {duration(day.mealMinutes)}
        </span>
      </button>
      {day.stayMinutes + travel + day.mealMinutes > DAY_LIMIT[intensity].minutes && <p className="text-xs text-[#d64545]">하루 기준 시간을 넘는 날이에요</p>}
      <ol className="mt-1">
        {start && <li className="py-1 pl-2 text-xs font-bold">🏨 {start.name} 출발</li>}
        {day.stops.map((s, i) => {
          const leg = day.legs[i];
          const from = i ? day.stops[i - 1] : start;
          const closed = closures?.stops[s.id];
          const box = !closed
            ? "border-2 border-[#4a3426]/30 bg-white/60"
            : closed.level === "closed"
              ? "border-2 border-[#d64545] bg-[#fde8e8]"
              : "border-2 border-dashed border-[#e08a2c] bg-[#fff3e2]";
          return (
            <div key={s.id} className="contents">
              {leg && from && <LegRow leg={leg} from={from} to={s} mode={mode} live={active ? live?.[i] : undefined} />}
              <li className={`flex items-center gap-2 rounded-2xl p-2 ${box}`}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{s.name}</span>
                  {s.note && <span className="block text-[11px] opacity-60">{s.note}</span>}
                  {closed && (
                    <span className={`block text-[11px] font-bold ${closed.level === "closed" ? "text-[#d64545]" : "text-[#b8620a]"}`}>
                      {closed.level === "closed" ? "🔴" : "🟠"} {closed.reason.replace(/일 수 있음$/, "")}일 수 있어요 · 일정을 옮겨 주세요
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs opacity-60">{duration(s.stay)}</span>
                {stopActions?.(s, i)}
              </li>
            </div>
          );
        })}
        {day.stops.length === 0 && empty}
        {day.back && end && lastFrom && <LegRow leg={day.back} from={lastFrom} to={end} mode={mode} live={active ? live?.[day.stops.length] : undefined} />}
        {end && <li className="py-1 pl-2 text-xs font-bold">🏨 {end.name} 도착</li>}
      </ol>
    </div>
  );
}

/** 일정 패널 아래 안내 (자동 일정·편집 공통) */
export function PlanNote({ intensity, lodging }: { intensity: Intensity; lodging: boolean }) {
  const meal = intensity === "packed" ? "각 1시간" : intensity === "normal" ? "각 1시간 15분" : "각 1시간 30분";
  return (
    <p className="mt-2 text-[11px] opacity-50">
      지도에는 날마다 다른 색으로 동선을 그려요. Day 제목을 누르면 그날 동선을 지도에서 크게 보여 주고 카카오 검색 시간을 불러와요 (대중교통은 대기 포함{" "}
      {TRANSIT_FACTOR}배, 지금 출발 기준). 하루 시간에는 점심·저녁 식사({meal})를 포함했어요. 날짜 나누기는 추정값 기준이고, 휴무일은 시작 날짜를 넣으면 표시하고(정보가 있는 명소만), 운영시간은 아직 반영하지 않았어요.{lodging && " 숙소 왕복은 구·군 중심(구청 근처) 기준이라 대략적인 값이에요."}
    </p>
  );
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
/** "2027-03-01" + d → "3/2(화)" */
export function dateLabel(start: string | undefined, d: number) {
  if (!start) return "";
  const [y, m, day] = start.split("-").map(Number);
  const t = new Date(y, m - 1, day + d);
  return `${t.getMonth() + 1}/${t.getDate()}(${WEEK[t.getDay()]})`;
}

/** Day 제목 옆: 날짜(시작 날짜를 넣었을 때), 숙소 옮기는 날 */
export function DayBadge({ startDate, d, start, end }: { startDate?: string; d: number; start: Named | null; end: Named | null }) {
  const moving = start && end && (start.lat !== end.lat || start.lng !== end.lng);
  return (
    <>
      {startDate && <span className="ml-1 text-xs">{dateLabel(startDate, d)}</span>}
      {moving && <span className="ml-1 rounded-full bg-[#4a3426] px-1.5 py-0.5 text-[10px] text-white">🧳 숙소 옮기는 날</span>}
    </>
  );
}

/** 패널 위 작은 알림: 휴무와 겹친 곳 수, 누르면 첫 그날로 */
export function ClosureAlert({ closures, onDay }: { closures: DayClosures[] | null; onDay: (d: number) => void }) {
  if (!closures) return null;
  const total = closures.reduce((n, c) => n + closureCount(c), 0);
  if (!total) return null;
  const first = closures.findIndex((c) => closureCount(c) > 0);
  return (
    <button
      type="button"
      onClick={() => onDay(first)}
      className="mb-1 w-full rounded-xl border-2 border-[#d64545] bg-[#fde8e8] px-2 py-1 text-left text-xs font-bold text-[#d64545]"
    >
      ⚠️ 휴무일과 겹친 곳이 {total}곳 있어요 · Day {first + 1} 보기
    </button>
  );
}
