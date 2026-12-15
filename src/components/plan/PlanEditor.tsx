"use client";

import { DAY_LIMIT, type Intensity, type Stop, type TravelMode } from "@/lib/itinerary";
import { ORIGINS, type Origin } from "@/lib/planData";
import {
  addDay, moveStop, removeDay, removeStop, setAnchor, setStyle, shiftStop, type AnchorOf, type EditedPlan,
} from "@/lib/planEdit";
import type { DayPlan, LegFn } from "@/lib/itinerary";
import LodgingSearch from "./LodgingSearch";
import { planClosures } from "@/lib/planClosures";
import PlanDay, { SaveButton, ClosureAlert, DayBadge, duration, KakaoButton, SheetHandle, sheetClass, type KakaoState, StyleLockNote, styleChip } from "./PlanDay";

export type EditorDay = { day: DayPlan; start: Origin | null; end: Origin | null };

type Props = {
  /** 버킷과 맞춘 편집 일정 */
  plan: EditedPlan;
  /** Style·방법 고정 (회색, 못 바꿈) */
  locked: boolean;
  days: EditorDay[];
  /** 버킷에 담았지만 일정에 없는 곳 */
  unplaced: Stop[];
  skipped: string[];
  /** 카카오 이동시간 반영 버튼 */
  kakao: KakaoState;
  /** 순서를 다시 짤 때 쓸 구간 이동시간 */
  leg: LegFn;
  /** 지금 Style 기준 방문지 (순서 다시 짜기용) */
  stops: Stop[];
  active: number | null;
  onActive: (day: number | null) => void;
  onChange: (plan: EditedPlan) => void;
  /** 고친 내용을 그대로 두고 여행 일정 화면으로 */
  onBack: () => void;
  /** 내 일정에 저장하기 창 열기 */
  onSave: () => void;
  /** 초기화: 편집 화면에 남은 채 자동으로 만든 일정으로 다시 채움 */
  onReset: () => void;
  onClose: () => void;
  /** 모바일: 접어서 제목 줄만 남김 (지도를 보려고) */
  collapsed: boolean;
  onToggleCollapse: () => void;
};

const anchorOf: AnchorOf = (id) => ORIGINS.find((o) => o.id === id) ?? null;

const LABEL = "w-16 shrink-0 text-xs font-extrabold opacity-70";
const small = "rounded-lg border border-[#4a3426]/40 bg-white px-1.5 py-0.5 text-[11px] font-bold disabled:opacity-30";


/** 날 사이 숙소 고르기 줄 */
function AnchorRow({ icon, label, value, onPick }: { icon: string; label: string; value: string; onPick: (id: string) => void }) {
  return (
    <div className="my-1.5 rounded-2xl border-2 border-dashed border-[#4a3426]/40 bg-[#fff3d6] px-2 py-1.5">
      <label className="flex items-center gap-1.5 text-xs font-extrabold">
        <span className="shrink-0">
          {icon} {label}
        </span>
        <select value={value} onChange={(e) => onPick(e.target.value)} className="min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] bg-white px-2 py-0.5 font-bold">
          <option value="">지정 안 함</option>
          {ORIGINS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.district}
            </option>
          ))}
        </select>
      </label>
      <LodgingSearch onPick={onPick} compact />
    </div>
  );
}

/** 자세히 편집하기: 밤별 숙소, 방문지 옮기기·빼기·순서, 날 추가·삭제. 바꿀 때마다 저장 (onChange) */
export default function PlanEditor({ plan, locked, days, unplaced, skipped, kakao, leg, stops, active, onActive, onChange, onBack, onSave, onReset, onClose, collapsed, onToggleCollapse }: Props) {
  const ctx = { stops, anchorOf, leg };
  const n = plan.days.length;
  const totalTravel = days.reduce((s, e) => s + e.day.travelMinutes, 0);
  const closures = planClosures(days.map((e) => e.day), plan.startDate);

  const anchorRow = (k: number) => {
    const [icon, label] = n === 1 ? (k === 0 ? ["🚩", "출발"] : ["🏁", "도착"]) : k === 0 ? ["🚩", "첫날 출발"] : k === n ? ["🏁", "마지막 날 도착"] : ["🏨", `${k}박`];
    return <AnchorRow key={`a${k}`} icon={icon} label={label} value={plan.anchors[k] ?? ""} onPick={(id) => onChange(setAnchor(plan, k, id, ctx))} />;
  };

  return (
    <section
      role="dialog"
      aria-label="일정 자세히 편집하기"
      className={sheetClass(collapsed)}
    >
      <SheetHandle collapsed={collapsed} onToggle={onToggleCollapse} />
      <div className="flex shrink-0 items-center justify-between gap-1">
        <button type="button" onClick={onBack} aria-label="여행 일정으로 돌아가기" className="shrink-0 rounded-full px-1 text-lg font-extrabold">
          ←
        </button>
        <h2 className="min-w-0 flex-1 text-base font-extrabold max-sm:cursor-pointer" onClick={onToggleCollapse}>
          ✏️ 일정 자세히 편집하기
        </h2>
        <button type="button" onClick={onClose} aria-label="일정 닫기" className="grid h-8 w-8 place-items-center rounded-full font-bold">
          ✕
        </button>
      </div>

      <p className="mt-2 shrink-0 rounded-2xl bg-[#ffd166]/50 px-3 py-1.5 text-sm font-extrabold">
        여행 기간: {n}일{n > 1 && <span className="ml-1 text-xs font-semibold opacity-70">({n - 1}박 {n}일)</span>}
        <span className="ml-2 text-xs font-semibold opacity-70">이동 합계 약 {duration(totalTravel)}</span>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("자동으로 만든 일정으로 되돌릴까요? 바꾼 숙소·순서·옮긴 곳이 모두 처음 상태로 돌아가요.")) onReset();
          }}
          className="float-right rounded-full border-2 border-[#4a3426] bg-white px-2 py-0.5 text-[11px] font-extrabold"
        >
          ↺ 초기화
        </button>
      </p>
      {days.some((e) => e.day.stops.length > 0) && (
        <div className="my-1.5 flex shrink-0 items-center gap-2">
          <SaveButton onClick={onSave} disabled={kakao.loading} />
          <span className="text-[11px] font-semibold opacity-60">다 짰으면 저장해서 보고서로 볼 수 있어요</span>
        </div>
      )}

      <ClosureAlert closures={closures} onDay={onActive} />
      <div data-scroll data-scrollbar className="min-h-0 flex-1 overflow-y-auto">
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className={LABEL}>여행 스타일</span>
          {(Object.keys(DAY_LIMIT) as Intensity[]).map((k) => (
            <button key={k} type="button" aria-pressed={plan.intensity === k} onClick={() => onChange(setStyle(plan, { intensity: k }, ctx))} disabled={locked} className={styleChip(plan.intensity === k, locked)}>
              {DAY_LIMIT[k].label}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className={LABEL}>여행 방법</span>
          {(["transit", "car"] as TravelMode[]).map((k) => (
            <button key={k} type="button" aria-pressed={plan.mode === k} onClick={() => onChange(setStyle(plan, { mode: k }, ctx))} disabled={locked} className={styleChip(plan.mode === k, locked)}>
              {k === "car" ? "자동차" : "대중교통"}
            </button>
          ))}
        </div>
        {locked && <StyleLockNote />}
        <label className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
          <span className={LABEL}>시작 날짜</span>
          <input
            type="date"
            value={plan.startDate ?? ""}
            onChange={(e) => {
              const next: EditedPlan = { ...plan, startDate: e.target.value };
              if (!e.target.value) delete next.startDate;
              onChange(next);
            }}
            className="rounded-xl border-2 border-[#4a3426] bg-white px-2 py-0.5"
          />
          <span className="text-[11px] font-semibold opacity-50">(선택)</span>
        </label>

        <p className="mt-1.5 text-[11px] opacity-60">날 사이의 숙소를 바꾸면 그 앞뒤 날 순서를 숙소 기준으로 다시 짜요. 숙소를 옮기면 이동이 줄어들 수 있어요.</p>
        {anchorRow(0)}
        {days.map((e, d) => {
          return (
            <div key={d} className="contents">
              <PlanDay
                d={d}
                day={e.day}
                start={e.start}
                end={e.end}
                mode={plan.mode}
                intensity={plan.intensity}
                active={active === d}
                onToggle={() => onActive(active === d ? null : d)}
                badge={<DayBadge startDate={plan.startDate} d={d} start={e.start} end={e.end} />}
                closures={closures?.[d]}
                stopActions={(s, i) => (
                  <span className="flex shrink-0 items-center gap-0.5">
                    <button type="button" aria-label={`${s.name} 위로`} disabled={i === 0} onClick={() => onChange(shiftStop(plan, d, i, -1))} className={small}>
                      ▲
                    </button>
                    <button
                      type="button"
                      aria-label={`${s.name} 아래로`}
                      disabled={i === e.day.stops.length - 1}
                      onClick={() => onChange(shiftStop(plan, d, i, 1))}
                      className={small}
                    >
                      ▼
                    </button>
                    <select
                      aria-label={`${s.name} 옮기기`}
                      value=""
                      onChange={(ev) => {
                        const v = ev.target.value;
                        if (v === "out") onChange(removeStop(plan, s.id));
                        else if (v) onChange(moveStop(plan, s.id, Number(v), ctx));
                      }}
                      className={small}
                    >
                      <option value="">옮기기</option>
                      {plan.days.map((_, t) =>
                        t === d ? null : (
                          <option key={t} value={t}>
                            Day {t + 1}로
                          </option>
                        ),
                      )}
                      <option value="out">일정에서 빼기</option>
                    </select>
                  </span>
                )}
                empty={
                  <li className="my-1 flex items-center justify-between rounded-2xl border-2 border-dashed border-[#4a3426]/30 px-2 py-2 text-xs opacity-80">
                    방문지가 없어요
                    {n > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onChange(removeDay(plan, d, ctx));
                          onActive(null); // 날 번호가 당겨지니 고른 날을 풂
                        }}
                        className={small}
                      >
                        이 날 지우기
                      </button>
                    )}
                  </li>
                }
              />
              {anchorRow(d + 1)}
            </div>
          );
        })}
        <button type="button" onClick={() => onChange(addDay(plan))} className="mt-1 w-full rounded-2xl border-2 border-dashed border-[#4a3426]/50 py-1.5 text-xs font-extrabold">
          + 날 추가
        </button>

        {unplaced.length > 0 && (
          <div className="mt-3 rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-2">
            <h3 className="text-xs font-extrabold">아직 안 넣은 곳 ({unplaced.length})</h3>
            <ul className="mt-1">
              {unplaced.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-1 text-sm">
                  <span className="min-w-0 flex-1 truncate font-bold">{s.walk ? "🥾 " : ""}{s.name}</span>
                  <span className="shrink-0 text-xs opacity-60">{duration(s.stay)}</span>
                  <select
                    aria-label={`${s.name} 넣을 날`}
                    value=""
                    onChange={(ev) => ev.target.value && onChange(moveStop(plan, s.id, Number(ev.target.value), ctx))}
                    className={small}
                  >
                    <option value="">넣을 날</option>
                    {plan.days.map((_, t) => (
                      <option key={t} value={t}>
                        Day {t + 1}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </div>
        )}

        {skipped.length > 0 && <p className="mt-2 text-xs opacity-60">숙소·면세점은 일정에서 뺐어요: {skipped.join(", ")}</p>}
        <button
          type="button"
          onClick={onBack}
          className="mt-3 w-full rounded-2xl border-2 border-[#4a3426] bg-[#ffd166] py-2 text-sm font-extrabold shadow-[2px_2px_0_#4a3426]"
        >
          ← 여행 일정으로 돌아가기
        </button>
      </div>
      <KakaoButton {...kakao} />
    </section>
  );
}
