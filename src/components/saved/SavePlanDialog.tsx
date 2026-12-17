"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages/ko";
import { NAME_MAX, SAVED_MAX, defaultName, type PlanSnapshot } from "@/lib/savedPlans";
import { useBackClose } from "./useBackClose";
import { useEscape } from "./useEscape";
import { newPlanId, useSavedPlans } from "./useSavedPlans";

type Props = {
  snapshot: PlanSnapshot;
  /** 저장됨: 고치던 일정을 이 저장본과 이어 줌 */
  onSaved: (id: string) => void;
  onOpenReport: (id: string) => void;
  onOpenList: () => void;
  onClose: () => void;
};

const button = "w-full rounded-full border-2 border-[#4a3426] px-4 py-2 text-sm font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px disabled:opacity-40";

/** 일정 저장 창: 이름 → 새로 저장 / (저장본을 고친 것이면) 덮어쓰기 */
export default function SavePlanDialog({ snapshot, onSaved, onOpenReport, onOpenList, onClose }: Props) {
  const { t } = useI18n();
  const { list, status, save } = useSavedPlans();
  const [busy, setBusy] = useState(false);
  const existing = list.find((s) => s.id === snapshot.plan.savedId) ?? null;
  const suggested = () => {
    const n = snapshot.plan.days.length;
    const base = n > 1 ? t("saved.defaultName", { nights: n - 1, days: n }) : t("saved.defaultDayTrip");
    return defaultName(n, list.map((s) => s.name), base);
  };
  // 직접 고치기 전에는 목록이 늦게 와도 맞는 이름이 나오게
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? existing?.name ?? suggested();
  const [newId] = useState(newPlanId);
  /** 계정의 일정을 불러오는 중: 덮어쓸 일정이 있는지 아직 모름 */
  const waiting = busy || status === "loading";
  const [error, setError] = useState<MessageKey | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const full = list.length >= SAVED_MAX;
  useEscape(onClose);
  useBackClose(onClose);

  const submit = async (overwriteId?: string) => {
    if (waiting) return;
    setBusy(true);
    const r = await save(name.trim() || existing?.name || suggested(), snapshot, newId, overwriteId);
    setBusy(false);
    if (!r.ok) {
      setError(`save.${r.reason}`);
      return;
    }
    setSavedId(r.id);
    onSaved(r.id);
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("save.title")}
        onClick={(e) => e.stopPropagation()}
        className="map-pop w-full max-w-sm rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">
            💾 {t("save.title")} <span className="text-sm font-semibold opacity-60">{list.length}/{SAVED_MAX}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="grid h-8 w-8 place-items-center rounded-full font-bold">
            ✕
          </button>
        </div>

        {savedId ? (
          <div className="mt-2 space-y-2">
            <p role="status" className="mb-3 text-sm font-bold break-keep">
              {t("save.done")}
            </p>
            <button type="button" autoFocus onClick={() => onOpenReport(savedId)} className={`${button} bg-[#2477c9] text-white`}>
              {t("save.openReport")}
            </button>
            <button type="button" onClick={onClose} className={`${button} bg-white`}>
              {t("save.keepPlanning")}
            </button>
          </div>
        ) : (
          <form
            className="mt-2 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (existing) void submit(existing.id);
              else if (!full) void submit();
            }}
          >
            <label className="block text-xs font-extrabold">
              {t("save.name")}
              <input
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setTyped(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-[#4a3426] bg-white px-3 py-2 text-base font-bold"
              />
            </label>
            <p className="text-[11px] break-keep opacity-60">{t(busy ? "save.saving" : status === "out" || status === "error" ? "save.note" : "save.noteAccount")}</p>
            {(error || full) && (
              <p role="alert" className="rounded-xl border-2 border-[#d64545] bg-[#fde8e8] px-3 py-1.5 text-xs font-bold break-keep text-[#d64545]">
                {t(error ?? (existing ? "save.overwriteOnly" : "save.full"), { n: SAVED_MAX })}
              </p>
            )}
            {existing && (
              <button type="submit" disabled={waiting} className={`${button} bg-[#2477c9] text-white`}>
                {t("save.overwrite")}
              </button>
            )}
            <button
              type={existing ? "button" : "submit"}
              disabled={full || waiting}
              onClick={existing ? () => void submit() : undefined}
              className={`${button} ${existing ? "bg-white" : "bg-[#2477c9] text-white"}`}
            >
              {existing ? t("save.asNew") : t("save.submit")}
            </button>
            {full && (
              <button type="button" onClick={onOpenList} className={`${button} bg-[#ffd166]`}>
                {t("save.openList")}
              </button>
            )}
          </form>
        )}
      </section>
    </div>,
    document.body,
  );
}
