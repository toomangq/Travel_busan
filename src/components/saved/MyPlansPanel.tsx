"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { DAY_LIMIT } from "@/lib/itinerary";
import { NAME_MAX, SAVED_MAX, type SavedPlan } from "@/lib/savedPlans";
import { useEscape } from "./useEscape";
import { useSavedPlans } from "./useSavedPlans";

/** 지도의 '내 버킷' 바로 위 버튼 */
export function MyPlansButton({ onClick }: { onClick: () => void }) {
  const count = useSavedPlans().list.length;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`내 일정 열기, ${count}개 저장됨`}
      title="내 일정"
      className="relative mb-1 flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] text-[#4a3426] shadow-[3px_4px_0_#4a3426] transition active:translate-y-0.5 active:shadow-[2px_2px_0_#4a3426]"
    >
      <span aria-hidden="true" className="text-2xl leading-none">📋</span>
      <span aria-hidden="true" className="text-[11px] leading-none font-extrabold whitespace-nowrap">내 일정</span>
      {count > 0 && (
        <span key={count} className="badge-bump absolute -top-2.5 -right-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-1 text-xs leading-none font-extrabold">
          {count}
        </span>
      )}
    </button>
  );
}

const when = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

const small = "rounded-full border-2 border-[#4a3426]/50 bg-white px-2.5 py-1 text-xs font-bold";

function Row({ s, onOpen }: { s: SavedPlan; onOpen: () => void }) {
  const { rename, remove } = useSavedPlans();
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const n = s.plan.days.length;
  return (
    <li className="rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-3">
      {draft === null ? (
        <button type="button" onClick={onOpen} className="block w-full text-left">
          <span className="block font-extrabold break-words">{s.name}</span>
          <span className="block text-xs opacity-60">
            {n > 1 ? `${n - 1}박 ${n}일` : "당일"} · 방문지 {s.plan.days.flat().length}곳 · {DAY_LIMIT[s.plan.intensity].label} · {s.plan.mode === "car" ? "자동차" : "대중교통"}
          </span>
          <span className="block text-xs opacity-60">
            {s.plan.startDate && `${s.plan.startDate.replaceAll("-", ".")} 출발 · `}
            {when(s.savedAt)} 저장
          </span>
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const ok = rename(s.id, draft);
            setFailed(!ok);
            if (ok) setDraft(null);
          }}
          className="flex gap-1.5"
        >
          <input
            autoFocus
            data-own-escape
            onKeyDown={(e) => {
              if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
              e.stopPropagation();
              setDraft(null); // 이름 바꾸기만 취소
            }}
            aria-label="새 이름"
            value={draft}
            maxLength={NAME_MAX}
            onChange={(e) => setDraft(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] bg-white px-2 py-1 text-base font-bold"
          />
          <button type="submit" className={small}>확인</button>
          <button type="button" onClick={() => setDraft(null)} className={small}>취소</button>
        </form>
      )}
      {failed && <p role="alert" className="mt-1 text-xs font-bold text-[#d64545]">브라우저 저장 공간이 막혀 바꾸지 못했어요.</p>}
      {draft === null && (
        <div className="mt-2 flex gap-1.5">
          <button type="button" onClick={onOpen} className="rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1 text-xs font-extrabold">
            📋 보고서 보기
          </button>
          <button type="button" onClick={() => setDraft(s.name)} aria-label={`${s.name} 이름 바꾸기`} className={small}>
            이름 바꾸기
          </button>
          <button
            type="button"
            aria-label={`${s.name} 삭제`}
            onClick={() => {
              if (window.confirm(`'${s.name}' 일정을 삭제할까요? 되돌릴 수 없어요.`)) setFailed(!remove(s.id));
            }}
            className={small}
          >
            삭제
          </button>
        </div>
      )}
    </li>
  );
}

/** 내 일정: 저장한 일정 목록 (최근에 저장한 것이 위로). covered 면 보고서가 위에 떠 있음 */
export default function MyPlansPanel({ covered, onOpen, onClose }: { covered: boolean; onOpen: (id: string) => void; onClose: () => void }) {
  const { list } = useSavedPlans();
  useEscape(onClose, !covered);
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/30 sm:items-stretch sm:justify-start" onClick={onClose}>
      <section
        role="dialog"
        aria-label="내 일정"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full flex-col rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-r-3xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">
            📋 내 일정 <span className="text-sm font-semibold opacity-60">{list.length}/{SAVED_MAX}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10">
            ✕
          </button>
        </div>
        {list.length === 0 ? (
          <p className="mt-6 mb-4 text-center text-sm break-keep opacity-70">
            아직 저장한 일정이 없어요. 버킷리스트에서 일정을 만든 뒤 <b>일정 저장</b> 버튼을 눌러 보세요.
          </p>
        ) : (
          <ul data-scrollbar className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
            {[...list].sort((a, b) => b.savedAt - a.savedAt).map((s) => (
              <Row key={s.id} s={s} onOpen={() => onOpen(s.id)} />
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] break-keep opacity-60">이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 함께 사라져요.</p>
      </section>
    </div>,
    document.body,
  );
}
