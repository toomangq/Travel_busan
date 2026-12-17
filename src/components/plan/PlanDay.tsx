"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { DAY_LIMIT, entryOf, exitOf, type DayPlan, type Intensity, type Leg, type Point, type Stop, type TravelMode } from "@/lib/itinerary";
import { closureCount, type DayClosures } from "@/lib/planClosures";
import type { Origin } from "@/lib/planData";
import { PlanFood, WalkMemberFood } from "../map/NearbyFood";
import { dayColor } from "./PlanLayer";

/**
 * 일정 패널 바깥 틀: 모바일은 아래에서 올라오는 시트(접으면 제목 줄만 남김), 넓은 화면은 왼쪽 패널.
 * 모바일 앱 안 브라우저에서 시트 배경·제목이 안 그려지던 문제 때문에 별도 레이어(translateZ)로 두고,
 * 로딩 중에 갑자기 늘어나지 않게 높이를 고정함
 */
export const sheetClass = (collapsed: boolean) =>
  `absolute inset-x-0 bottom-0 z-40 flex max-h-[min(85dvh,100%)] flex-col max-sm:h-[min(85dvh,100%)] max-sm:[transform:translateZ(0)] rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3 pt-0 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] transition-transform duration-300 ease-out sm:inset-y-0 sm:right-auto sm:max-h-none sm:w-96 sm:translate-y-0 sm:rounded-none sm:rounded-r-3xl sm:pt-3 sm:transition-none ${
    collapsed ? "max-sm:translate-y-[calc(100%-3.625rem-env(safe-area-inset-bottom))]" : ""
  }`;

/** 모바일 시트 손잡이: 눌러서 접기·펼치기 (지도를 눌러도 같은 동작) */
export function SheetHandle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? t("plan.expand") : t("plan.collapse")}
      aria-expanded={!collapsed}
      className="-mx-3 flex shrink-0 justify-center pt-2 pb-1 sm:hidden"
    >
      <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[#4a3426]/35" />
    </button>
  );
}

export type Named = Point & { name: string };

/** from·to 는 번역 전(한국어) 이름: 카카오맵 길찾기에 그대로 넘김 */
export function LegRow({ leg, from, to, mode }: { leg: Leg; from: Named; to: Named; mode: TravelMode }) {
  const { t, duration, mode: modeName } = useI18n();
  const at = (p: Named) => `${encodeURIComponent(p.name.replace(/[,/]/g, " "))},${p.lat},${p.lng}`;
  const by = leg.walk ? "walk" : mode === "car" ? "car" : "traffic";
  return (
    <li className="flex items-center justify-between gap-2 py-1 pl-8 text-xs opacity-70">
      <span>
        {leg.walk ? "🚶" : mode === "car" ? "🚗" : "🚌"}{" "}
        {t("plan.leg", { mode: modeName(leg.walk ? "walk" : mode), time: duration(leg.minutes), source: t(leg.kakao ? "plan.sourceKakao" : "plan.sourceEstimate") })}
      </span>
      <a href={`https://map.kakao.com/link/by/${by}/${at(from)}/${at(to)}`} target="_blank" rel="noreferrer" className="shrink-0 underline">
        {t("plan.directions")}
      </a>
    </li>
  );
}

type Props = {
  d: number;
  day: DayPlan;
  start: Origin | null;
  end: Origin | null;
  mode: TravelMode;
  intensity: Intensity;
  active: boolean;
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
export default function PlanDay({ d, day, start, end, mode, intensity, active, onToggle, badge, stopActions, empty, closures }: Props) {
  const { t, duration, holiday, closure, stop, origin } = useI18n();
  const travel = day.travelMinutes;
  const lastFrom = day.stops.length ? exitOf(day.stops[day.stops.length - 1]) : start;
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-pressed={active}
        onClick={onToggle}
        className={`block w-full rounded-xl px-1 text-left text-sm font-extrabold ${active ? "bg-[#ffd166]/40" : ""}`}
        style={{ color: dayColor(d) }}
      >
        {t("plan.day", { n: d + 1 })}
        {badge}
        {closures?.holiday && <span className="ml-1 text-xs text-[#d64545]">🎌 {holiday(closures.holiday)}</span>}
        {closureCount(closures) > 0 && (
          <span className="ml-1 rounded-full bg-[#d64545] px-1.5 py-0.5 text-[10px] whitespace-nowrap text-white">{t("plan.closedCount", { n: closureCount(closures) })}</span>
        )}
        <span className="ml-2 text-xs font-semibold text-[#3b2a1e]/60">
          {t("plan.daySummary", { stay: duration(day.stayMinutes), travel: duration(travel), meal: duration(day.mealMinutes) })}
        </span>
      </button>
      {day.stayMinutes + travel + day.mealMinutes > DAY_LIMIT[intensity].minutes && <p className="text-xs text-[#d64545]">{t("plan.overLimit")}</p>}
      <ol className="mt-1">
        {start && <li className="py-1 pl-2 text-xs font-bold">{t("plan.depart", { name: origin(start)!.name })}</li>}
        {day.stops.map((s, i) => {
          const leg = day.legs[i];
          // 걷기 루트는 종착점에서 나가고 시작점으로 들어옴
          const from = i ? exitOf(day.stops[i - 1]) : start;
          if (s.walk) {
            return (
              <div key={s.id} className="contents">
                {leg && from && <LegRow leg={leg} from={from} to={entryOf(s)} mode={mode} />}
                <WalkBox s={s} n={i + 1} d={d} closures={closures} actions={stopActions?.(s, i)} food />
              </div>
            );
          }
          const closed = closures?.stops[s.id];
          const shown = stop(s);
          const box = !closed
            ? "border-2 border-[#4a3426]/30 bg-white/60"
            : closed.level === "closed"
              ? "border-2 border-[#d64545] bg-[#fde8e8]"
              : "border-2 border-dashed border-[#e08a2c] bg-[#fff3e2]";
          return (
            <div key={s.id} className="contents">
              {leg && from && <LegRow leg={leg} from={from} to={s} mode={mode} />}
              <li className={`flex items-center gap-2 rounded-2xl p-2 ${box}`}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-bold break-words">{shown.name}</span>
                  {shown.note && <span className="block text-[11px] opacity-60">{shown.note}</span>}
                  {closed && (
                    <span className={`block text-[11px] font-bold ${closed.level === "closed" ? "text-[#d64545]" : "text-[#b8620a]"}`}>
                      {t("plan.moveClosed", { closure: closure(closed) })}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs opacity-60">{duration(s.stay)}</span>
                {stopActions?.(s, i)}
              </li>
              <PlanFood id={s.id} lat={s.lat} lng={s.lng} />
            </div>
          );
        })}
        {day.stops.length === 0 && empty}
        {day.back && end && lastFrom && <LegRow leg={day.back} from={lastFrom} to={end} mode={mode} />}
        {end && <li className="py-1 pl-2 text-xs font-bold">{t("plan.arrive", { name: origin(end)!.name })}</li>}
      </ol>
    </div>
  );
}

/**
 * 걷기 루트 묶음: 버킷리스트 묶음과 같은 푸른 점선 박스. 소요 시간은 루트 전체로 한 번,
 * 안에는 걷는 방향대로 시작점 → 지나는 명소 → 종착점 (휴무인 명소는 그 줄에 표시)
 */
export function WalkBox({ s, n, d, closures, actions, food }: { s: Stop; n: number; d: number; closures?: DayClosures; actions?: ReactNode; /** 명소마다 근처 맛집을 눌러 펼침 (일정 화면 전용. 보고서·A4 는 StaticFood 로 정적 표시) */ food?: boolean }) {
  const { t, duration, closure, stop } = useI18n();
  const w = stop(s).walk!;
  const members = w.reversed ? [...w.members].reverse() : w.members;
  const [from, to] = w.reversed ? [w.end, w.start] : [w.start, w.end];
  return (
    <li className="rounded-3xl border-[2.5px] border-dashed border-[#2f8fd8] bg-[#e8f4fd]/70 p-2">
      <div className="flex items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
          {n}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">🥾 {w.title}</span>
          <span className="block text-[11px] font-bold text-[#1f6fae]">
            {t("plan.together")}
          </span>
        </span>
        <span className="shrink-0 text-right text-xs">
          <span className="block font-bold">{duration(s.stay)}</span>
          {w.durationNote && <span className="block text-[10px] opacity-60">{w.durationNote}</span>}
        </span>
      </div>
      {/* 편집 버튼은 제목 줄을 좁히지 않게 아래 줄에 (박스째 옮기기·순서 바꾸기) */}
      {actions && <div className="mt-1 flex items-center justify-end gap-1">{actions}</div>}
      <ol className="mt-1.5 space-y-0.5 pl-8 text-xs">
        <li className="font-bold text-[#1f6fae]">{t("plan.walkStart", { name: from.name })}</li>
        {members.map((m) => {
          const closed = closures?.stops[m.id];
          const className = closed ? (closed.level === "closed" ? "font-bold text-[#d64545]" : "font-bold text-[#b8620a]") : "";
          const label = (
            <>
              · {m.name}
              {closed && ` — ${closure(closed)}`}
            </>
          );
          return food ? (
            <WalkMemberFood key={m.id} id={m.id} className={className}>
              {label}
            </WalkMemberFood>
          ) : (
            <li key={m.id} className={className}>
              {label}
            </li>
          );
        })}
        <li className="font-bold text-[#1f6fae]">{t("plan.walkEnd", { name: to.name })}</li>
      </ol>
    </li>
  );
}

/** 일정 패널 맨 아래: 누를 때만 카카오 이동시간을 조회 (쿼터 절약) */
export type KakaoState = { loading: boolean; pending: boolean; failed: boolean; apply: () => void };
export function KakaoButton({ loading, pending, failed, apply }: KakaoState) {
  const { t } = useI18n();
  if (!pending && !loading) return null;
  return (
    <button
      type="button"
      onClick={apply}
      disabled={loading}
      className="mt-2 w-full shrink-0 rounded-2xl border-2 border-[#4a3426] bg-[#ffd166] py-2 text-sm font-extrabold shadow-[2px_2px_0_#4a3426] disabled:opacity-60"
    >
      {loading ? t("plan.kakaoLoading") : failed ? t("plan.kakaoRetry") : t("plan.kakaoApply")}
    </button>
  );
}

/** 일정 저장 (여행 일정·자세히 편집하기 공통). 카카오 조회 중에는 잠금: 순서가 바뀔 수 있고, 저장하면 조회가 중단됨 */
export function SaveButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="shrink-0 rounded-full border-2 border-[#4a3426] bg-[#2477c9] px-3 py-1 text-xs font-extrabold text-white shadow-[2px_2px_0_#4a3426] disabled:opacity-40">
      {t("plan.save")}
    </button>
  );
}

/** Day 제목 옆: 날짜(시작 날짜를 넣었을 때), 숙소 옮기는 날 */
export function DayBadge({ startDate, d, start, end }: { startDate?: string; d: number; start: Named | null; end: Named | null }) {
  const { t, date } = useI18n();
  const moving = start && end && (start.lat !== end.lat || start.lng !== end.lng);
  return (
    <>
      {startDate && <span className="ml-1 text-xs">{date(startDate, d)}</span>}
      {moving && <span className="ml-1 rounded-full bg-[#4a3426] px-1.5 py-0.5 text-[10px] whitespace-nowrap text-white">{t("plan.changeStay")}</span>}
    </>
  );
}

/** 패널 위 작은 알림: 휴무와 겹친 곳 수, 누르면 첫 그날로 */
export function ClosureAlert({ closures, onDay }: { closures: DayClosures[] | null; onDay: (d: number) => void }) {
  const { t } = useI18n();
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
      {t("plan.closureAlert", { n: total, day: first + 1 })}
    </button>
  );
}

/** 여행 Style·방법 고르기 단추. locked 면 회색 (놓칠 수 없는 명소 루트가 체크된 동안) */
export const styleChip = (on: boolean, locked = false) =>
  `rounded-full border-2 px-3 py-1 text-xs font-extrabold ${
    locked
      ? `cursor-not-allowed ${on ? "border-gray-400 bg-gray-300 text-gray-600" : "border-gray-300 bg-gray-100 text-gray-400"}`
      : `border-[#4a3426] ${on ? "bg-[#ffd166]" : "bg-white"}`
  }`;

export function StyleLockNote() {
  const { t } = useI18n();
  return <p className="mt-1 text-[11px] break-keep text-gray-500">{t("plan.locked")}</p>;
}
