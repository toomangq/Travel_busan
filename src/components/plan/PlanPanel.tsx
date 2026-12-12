"use client";

import { DAY_LIMIT, type DayPlan, type Intensity, type Leg, type Point, type TravelMode } from "@/lib/itinerary";
import { ORIGINS } from "@/lib/planData";
import LodgingSearch from "./LodgingSearch";
import { dayColor } from "./PlanLayer";
import { TRANSIT_FACTOR, useLiveLegs, type LiveLeg } from "./useLiveLegs";

export type PlanSettings = { intensity: Intensity; mode: TravelMode; originId: string };

type Props = {
  settings: PlanSettings;
  onChange: (s: PlanSettings) => void;
  days: DayPlan[];
  skipped: string[];
  active: number | null;
  onActive: (day: number | null) => void;
  onClose: () => void;
};

const duration = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

type Named = Point & { name: string };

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

const LABEL = "w-16 shrink-0 text-xs font-extrabold opacity-70";

const chip = (on: boolean) =>
  `rounded-full border-2 border-[#4a3426] px-3 py-1 text-xs font-extrabold ${on ? "bg-[#ffd166]" : "bg-white"}`;

/** 일정 만들기 패널: 모바일은 아래쪽, 넓은 화면은 왼쪽 */
export default function PlanPanel({ settings, onChange, days, skipped, active, onActive, onClose }: Props) {
  const origin = ORIGINS.find((o) => o.id === settings.originId) ?? null;
  // 카카오 조회는 날짜 하나를 골랐을 때만 (쿼터 절약). 순서: 방문지별 이동, 마지막은 돌아가는 이동
  const day = active === null ? null : days[active];
  const liveLegs: LiveLeg[] = day
    ? [...day.stops, origin].map((to, i) => {
        const from = i ? day.stops[i - 1] : origin;
        const leg = i < day.stops.length ? day.legs[i] : day.back;
        return from && to && leg && !leg.walk ? { from, to } : null;
      })
    : [];
  const live = useLiveLegs(liveLegs, settings.mode);
  const liveTravel = (d: DayPlan) =>
    [...d.legs, d.back].reduce((n, leg, i) => n + (leg ? (live[i] ?? leg.minutes) : 0), 0);
  return (
    <section
      role="dialog"
      aria-label="여행 일정"
      className="absolute inset-x-0 bottom-0 z-40 flex max-h-[62dvh] flex-col rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] sm:inset-y-0 sm:right-auto sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-r-3xl"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-extrabold">🗓️ 여행 일정</h2>
        <button type="button" onClick={onClose} aria-label="일정 닫기" className="grid h-8 w-8 place-items-center rounded-full font-bold">
          ✕
        </button>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <span className={LABEL}>여행 Style</span>
        {(Object.keys(DAY_LIMIT) as Intensity[]).map((k) => (
          <button key={k} type="button" aria-pressed={settings.intensity === k} onClick={() => onChange({ ...settings, intensity: k })} className={chip(settings.intensity === k)}>
            {DAY_LIMIT[k].label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span className={LABEL}>여행 방법</span>
        {(["transit", "car"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={settings.mode === k} onClick={() => onChange({ ...settings, mode: k })} className={chip(settings.mode === k)}>
            {k === "car" ? "자동차" : "대중교통"}
          </button>
        ))}
      </div>
      <label className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
        <span className={LABEL}>숙소 위치</span>
        <select
          value={settings.originId}
          onChange={(e) => onChange({ ...settings, originId: e.target.value })}
          className="min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] bg-white px-2 py-1"
        >
          <option value="">지정 안 함</option>
          {ORIGINS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.district}
            </option>
          ))}
        </select>
      </label>
      <LodgingSearch onPick={(district) => onChange({ ...settings, originId: district })} />

      {days.length === 0 ? (
        <p className="my-6 text-center text-sm opacity-70">일정에 넣을 곳이 없어요. 버킷리스트에 방문할 곳을 담아 주세요.</p>
      ) : (
        <>
          <p className="mt-2 shrink-0 rounded-2xl bg-[#ffd166]/50 px-3 py-1.5 text-sm font-extrabold">
            추천 여행 기간: {days.length}일
            {days.length > 1 && <span className="ml-1 text-xs font-semibold opacity-70">({days.length - 1}박 {days.length}일)</span>}
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {days.map((day, d) =>
              (
                <div key={d} className="mt-2">
                  <button
                    type="button"
                    aria-pressed={active === d}
                    onClick={() => onActive(active === d ? null : d)}
                    className={`block w-full rounded-xl px-1 text-left text-sm font-extrabold ${active === d ? "bg-[#ffd166]/40" : ""}`}
                    style={{ color: dayColor(d) }}
                  >
                    Day {d + 1}
                    <span className="ml-2 text-xs font-semibold text-[#3b2a1e]/60">
                      관람 {duration(day.stayMinutes)} · 이동 {duration(active === d ? liveTravel(day) : day.travelMinutes)} · 식사 {duration(day.mealMinutes)}
                    </span>
                  </button>
                  {day.stayMinutes + (active === d ? liveTravel(day) : day.travelMinutes) + day.mealMinutes > DAY_LIMIT[settings.intensity].minutes && (
                    <p className="text-xs text-[#d64545]">하루 기준 시간을 넘는 날이에요</p>
                  )}
                  <ol className="mt-1">
                    {origin && <li className="py-1 pl-2 text-xs font-bold">🏨 {origin.name} 출발</li>}
                    {day.stops.map((s, i) => {
                      const leg = day.legs[i];
                      const from = i ? day.stops[i - 1] : origin;
                      return (
                        <div key={s.id} className="contents">
                          {leg && from && <LegRow leg={leg} from={from} to={s} mode={settings.mode} live={active === d ? live[i] : undefined} />}
                          <li className="flex items-center gap-2 rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-2">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
                              {i + 1}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold">{s.name}</span>
                              {s.note && <span className="block text-[11px] opacity-60">{s.note}</span>}
                            </span>
                            <span className="shrink-0 text-xs opacity-60">{duration(s.stay)}</span>
                          </li>
                        </div>
                      );
                    })}
                    {day.back && origin && <LegRow leg={day.back} from={day.stops[day.stops.length - 1]} to={origin} mode={settings.mode} live={active === d ? live[day.stops.length] : undefined} />}
                    {origin && <li className="py-1 pl-2 text-xs font-bold">🏨 {origin.name} 도착</li>}
                  </ol>
                </div>
              ),
            )}
            {skipped.length > 0 && <p className="mt-2 text-xs opacity-60">숙소·면세점은 일정에서 뺐어요: {skipped.join(", ")}</p>}
            <p className="mt-2 text-[11px] opacity-50">지도에는 날마다 다른 색으로 동선을 그려요. Day 제목을 누르면 그날 동선을 지도에서 크게 보여 주고 카카오 검색 시간을 불러와요 (대중교통은 대기 포함 {TRANSIT_FACTOR}배, 지금 출발 기준). 하루 시간에는 점심·저녁 식사({settings.intensity === "packed" ? "각 1시간" : settings.intensity === "normal" ? "각 1시간 15분" : "각 1시간 30분"})를 포함했어요. 날짜 나누기는 추정값 기준이고, 휴무일·운영시간은 아직 반영하지 않았어요.{origin && " 숙소 왕복은 구·군 중심(구청 근처) 기준이라 대략적인 값이에요."}</p>
          </div>
        </>
      )}
    </section>
  );
}
