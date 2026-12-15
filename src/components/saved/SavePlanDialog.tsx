"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { NAME_MAX, SAVED_MAX, defaultName, type PlanSnapshot } from "@/lib/savedPlans";
import { useEscape } from "./useEscape";
import { useSavedPlans } from "./useSavedPlans";

type Props = {
  snapshot: PlanSnapshot;
  /** 저장됨: 고치던 일정을 이 저장본과 이어 줌 */
  onSaved: (id: string) => void;
  onOpenReport: (id: string) => void;
  onOpenList: () => void;
  onClose: () => void;
};

const FAIL = {
  full: `${SAVED_MAX}개가 모두 찼어요. 내 일정에서 하나를 지워 주세요.`,
  missing: "덮어쓸 일정이 지워졌어요. 새 일정으로 저장해 주세요.",
  blocked: "저장하지 못했어요. 브라우저의 저장 공간이 막혀 있거나 가득 찼어요 (시크릿 모드인지 확인해 주세요).",
};

const button = "w-full rounded-full border-2 border-[#4a3426] px-4 py-2 text-sm font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px disabled:opacity-40";

/** 일정 저장 창: 이름 → 새로 저장 / (저장본을 고친 것이면) 덮어쓰기 */
export default function SavePlanDialog({ snapshot, onSaved, onOpenReport, onOpenList, onClose }: Props) {
  const { list, save } = useSavedPlans();
  const existing = list.find((s) => s.id === snapshot.plan.savedId) ?? null;
  const [name, setName] = useState(() => existing?.name ?? defaultName(snapshot.plan.days.length, list.map((s) => s.name)));
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const full = list.length >= SAVED_MAX;
  useEscape(onClose);

  const submit = (overwriteId?: string) => {
    const r = save(name, snapshot, overwriteId);
    if (!r.ok) {
      setError(FAIL[r.reason]);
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
        aria-label="일정 저장"
        onClick={(e) => e.stopPropagation()}
        className="map-pop w-full max-w-sm rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">
            💾 일정 저장 <span className="text-sm font-semibold opacity-60">{list.length}/{SAVED_MAX}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="grid h-8 w-8 place-items-center rounded-full font-bold">
            ✕
          </button>
        </div>

        {savedId ? (
          <div className="mt-2 space-y-2">
            <p role="status" className="mb-3 text-sm font-bold break-keep">
              ✅ 저장했어요. 지도의 ‘내 일정’ 버튼에서 언제든 다시 볼 수 있어요.
            </p>
            <button type="button" autoFocus onClick={() => onOpenReport(savedId)} className={`${button} bg-[#2477c9] text-white`}>
              📋 보고서로 보기
            </button>
            <button type="button" onClick={onClose} className={`${button} bg-white`}>
              계속 일정 짜기
            </button>
          </div>
        ) : (
          <form
            className="mt-2 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (existing) submit(existing.id);
              else if (!full) submit();
            }}
          >
            <label className="block text-xs font-extrabold">
              일정 이름
              <input
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-[#4a3426] bg-white px-3 py-2 text-base font-bold"
              />
            </label>
            <p className="text-[11px] break-keep opacity-60">이 브라우저에만 저장돼요. 카카오 이동시간은 저장되지 않아 보고서에는 추정 시간으로 나와요.</p>
            {(error || full) && (
              <p role="alert" className="rounded-xl border-2 border-[#d64545] bg-[#fde8e8] px-3 py-1.5 text-xs font-bold break-keep text-[#d64545]">
                {error ?? (existing ? `${SAVED_MAX}개가 모두 차서 덮어쓰기만 할 수 있어요.` : FAIL.full)}
              </p>
            )}
            {existing && (
              <button type="submit" className={`${button} bg-[#2477c9] text-white`}>
                기존 일정에 덮어쓰기
              </button>
            )}
            <button
              type={existing ? "button" : "submit"}
              disabled={full}
              onClick={existing ? () => submit() : undefined}
              className={`${button} ${existing ? "bg-white" : "bg-[#2477c9] text-white"}`}
            >
              {existing ? "새 일정으로 저장" : "저장하기"}
            </button>
            {full && (
              <button type="button" onClick={onOpenList} className={`${button} bg-[#ffd166]`}>
                📋 내 일정 열기
              </button>
            )}
          </form>
        )}
      </section>
    </div>,
    document.body,
  );
}
