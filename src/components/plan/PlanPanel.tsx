"use client";

import { useEffect } from "react";
import { DAY_LIMIT, type DayPlan, type Intensity, type Stop, type TravelMode } from "@/lib/itinerary";
import { useI18n } from "@/i18n/I18nProvider";
import { ORIGINS } from "@/lib/planData";
import LodgingSearch from "./LodgingSearch";
import type { EditedPlan } from "@/lib/planEdit";
import { planClosures } from "@/lib/planClosures";
import PlanDay, { SaveButton, ClosureAlert, DayBadge, KakaoButton, SheetHandle, sheetClass, type KakaoState, StyleLockNote, styleChip } from "./PlanDay";
import type { DayEnds } from "./PlanLayer";

export type PlanSettings = { intensity: Intensity; mode: TravelMode; originId: string };

type Props = {
  settings: PlanSettings;
  /** Style·방법 고정 (회색, 못 바꿈) */
  locked: boolean;
  /** 일정 화면에 처음 들어왔고 숙소가 지정 안 함 → 말풍선 안내를 잠깐 띄움 */
  originHint: boolean;
  onOriginHintDone: () => void;
  onChange: (s: PlanSettings) => void;
  days: DayPlan[];
  /** 날마다 출발·도착 숙소 (days 와 같은 길이) */
  ends: DayEnds[];
  /** 자세히 편집하기에서 고친 일정. 있으면 이 일정을 보여 줌 (설정 고르기는 숨김) */
  edited: EditedPlan | null;
  /** 고친 일정에 아직 없는 곳 (고친 뒤 새로 담은 곳 등) → 안내, 누르면 편집 화면 */
  unplaced: Stop[];
  skipped: string[];
  /** 카카오 이동시간 반영 버튼 */
  kakao: KakaoState;
  active: number | null;
  onActive: (day: number | null) => void;
  onClose: () => void;
  /** 자세히 편집하기 (편집한 일정이 없으면 자동 일정을 복사해 시작) */
  onEdit: () => void;
  /** 내 일정에 저장하기 창 열기 */
  onSave: () => void;
  /** 초기화: 편집한 일정을 지우고 자동으로 짠 일정으로 */
  onReset: () => void;
  /** 모바일: 접어서 제목 줄만 남김 (지도를 보려고) */
  collapsed: boolean;
  onToggleCollapse: () => void;
};

const LABEL = "w-16 in-[:lang(en)]:w-20 shrink-0 text-xs font-extrabold opacity-70";


/** 일정 만들기 패널: 모바일은 아래쪽, 넓은 화면은 왼쪽 */
export default function PlanPanel({ settings, locked, originHint, onOriginHintDone, onChange, days, ends, edited, unplaced, skipped, kakao, active, onActive, onClose, onEdit, onSave, onReset, collapsed, onToggleCollapse }: Props) {
  const { t, pace, mode: modeName, district, stop, period, skipped: localSkipped } = useI18n();
  const intensity = edited?.intensity ?? settings.intensity;
  const mode = edited?.mode ?? settings.mode;
  const closures = planClosures(days, edited?.startDate);
  const showOriginHint = originHint && !edited && !settings.originId;
  useEffect(() => {
    if (!showOriginHint) return;
    const timer = setTimeout(onOriginHintDone, 3500); // globals.css 의 hint-bubble 길이와 같게
    return () => clearTimeout(timer);
  }, [showOriginHint, onOriginHintDone]);
  return (
    <section
      role="dialog"
      aria-label={t("plan.title")}
      className={sheetClass(collapsed)}
    >
      <SheetHandle collapsed={collapsed} onToggle={onToggleCollapse} />
      <div className="flex shrink-0 items-center justify-between">
        <h2 className="min-w-0 flex-1 text-base font-extrabold max-sm:cursor-pointer" onClick={onToggleCollapse}>
          🗓️ {t("plan.title")}
        </h2>
        <button type="button" onClick={onClose} aria-label={t("plan.close")} className="grid h-8 w-8 place-items-center rounded-full font-bold">
          ✕
        </button>
      </div>

      {edited ? (
        <p className="mt-1 rounded-2xl border-2 border-dashed border-[#4a3426]/40 bg-[#fff3d6] px-3 py-1.5 text-xs font-bold">
          {t("plan.editedNote", { pace: pace(edited.intensity), mode: modeName(edited.mode) })}
        </p>
      ) : (
        <>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className={LABEL}>{t("plan.pace")}</span>
          {(Object.keys(DAY_LIMIT) as Intensity[]).map((k) => (
            <button key={k} type="button" aria-pressed={settings.intensity === k} onClick={() => onChange({ ...settings, intensity: k })} disabled={locked} className={styleChip(settings.intensity === k, locked)}>
              {pace(k)}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className={LABEL}>{t("plan.mode")}</span>
          {(["transit", "car"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={settings.mode === k} onClick={() => onChange({ ...settings, mode: k })} disabled={locked} className={styleChip(settings.mode === k, locked)}>
              {modeName(k)}
            </button>
          ))}
        </div>
        {locked && <StyleLockNote />}
        <div className="relative">
          <label className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
            <span className={LABEL}>{t("plan.stay")}</span>
            <select
              value={settings.originId}
              onChange={(e) => onChange({ ...settings, originId: e.target.value })}
              className={`min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] px-2 py-1 ${settings.originId ? "bg-white" : "bg-[#fde8e8]"}`}
            >
              <option value="">{t("plan.notSet")}</option>
              {ORIGINS.map((o) => (
                <option key={o.id} value={o.id}>
                  {district(o.district)}
                </option>
              ))}
            </select>
          </label>
          {showOriginHint && (
            // 숙소 고르기 칸 바로 아래 말풍선 (누르기를 막지 않고 잠시 뒤 사라짐)
            <p role="status" className="hint-bubble pointer-events-none absolute top-full left-[4.375rem] z-10 mt-2 w-max max-w-[calc(100%-4.375rem)] rounded-2xl border-2 border-[#4a3426] bg-[#fff3c4] px-3 py-1 text-[11px] font-extrabold break-keep shadow-[2px_2px_0_#4a3426]">
              <span aria-hidden="true" className="absolute -top-[6px] left-4 h-2.5 w-2.5 rotate-45 border-t-2 border-l-2 border-[#4a3426] bg-[#fff3c4]" />
              {t("plan.stayHint")}
            </p>
          )}
        </div>
        <LodgingSearch onPick={(district) => onChange({ ...settings, originId: district })} />
        </>
      )}

      {days.length === 0 ? (
        <div className="my-6 text-center">
          <p className="text-sm opacity-70">{t("plan.nothing")}</p>
          {edited && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t("plan.resetConfirm"))) onReset();
              }}
              className="mt-2 rounded-full border-2 border-[#4a3426] bg-white px-3 py-1 text-xs font-extrabold">
              {t("plan.reset")}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mt-2 shrink-0 rounded-2xl bg-[#ffd166]/50 px-3 py-1.5 text-sm font-extrabold">
            {t(edited ? "plan.length" : "plan.suggestedLength")}: {t("time.days", { days: days.length })}
            {days.length > 1 && <span className="ml-1 text-xs font-semibold opacity-70">({period(days.length)})</span>}
          </p>
          <div className="mt-1.5 flex shrink-0 flex-wrap gap-1.5">
            <button type="button" onClick={onEdit} className="rounded-full border-2 border-[#4a3426] bg-white px-3 py-1 text-xs font-extrabold shadow-[2px_2px_0_#4a3426]">
              {t("plan.edit")}
            </button>
            {days.some((d) => d.stops.length > 0) && <SaveButton onClick={onSave} disabled={kakao.loading} />}
            {edited && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t("plan.resetConfirm"))) onReset();
                }}
                className="rounded-full border-2 border-[#4a3426] bg-white px-3 py-1 text-xs font-extrabold shadow-[2px_2px_0_#4a3426]"
              >
                {t("plan.reset")}
              </button>
            )}
          </div>
          {edited && unplaced.length > 0 && (
            <button
              type="button"
              onClick={onEdit}
              className="mt-1.5 w-full shrink-0 rounded-xl border-2 border-[#2f8fd8] bg-[#e8f4fd] px-2 py-1 text-left text-xs font-bold break-keep text-[#1f6fae]"
            >
              {t("plan.unplaced", { n: unplaced.length })}
              <span className="block truncate font-semibold opacity-80">{unplaced.map((s) => stop(s).name).join(", ")}</span>
            </button>
          )}
          <ClosureAlert closures={closures} onDay={onActive} />
          <div data-scroll data-scrollbar className="min-h-0 flex-1 overflow-y-auto">
            {days.map((day, d) => (
              <PlanDay
                key={d}
                d={d}
                day={day}
                start={ends[d]?.start ?? null}
                end={ends[d]?.end ?? null}
                mode={mode}
                intensity={intensity}
                closures={closures?.[d]}
                badge={<DayBadge startDate={edited?.startDate} d={d} start={ends[d]?.start ?? null} end={ends[d]?.end ?? null} />}
                empty={<li className="my-1 rounded-2xl border-2 border-dashed border-[#4a3426]/30 px-2 py-2 text-xs opacity-70">{t("plan.emptyDay")}</li>}
                active={active === d}
                onToggle={() => onActive(active === d ? null : d)}
              />
            ))}
            {skipped.length > 0 && <p className="mt-2 text-xs opacity-60">{t("plan.skipped", { names: localSkipped(skipped).join(", ") })}</p>}
          </div>
          <KakaoButton {...kakao} />
        </>
      )}
    </section>
  );
}
