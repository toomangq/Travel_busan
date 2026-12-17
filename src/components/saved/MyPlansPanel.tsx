"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { NAME_MAX, SAVED_MAX, type SavedPlan } from "@/lib/savedPlans";
import type { LoginProvider } from "@/auth";
import AccountBox from "./AccountBox";
import { useBackClose } from "./useBackClose";
import { useEscape } from "./useEscape";
import { useSavedPlans } from "./useSavedPlans";

/** 지도의 '내 버킷' 바로 위 버튼 */
export function MyPlansButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  const count = useSavedPlans().list.length;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("saved.open", { n: count })}
      title={t("saved.title")}
      className="relative mb-1 flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] text-[#4a3426] shadow-[3px_4px_0_#4a3426] transition active:translate-y-0.5 active:shadow-[2px_2px_0_#4a3426]"
    >
      <span aria-hidden="true" className="text-2xl leading-none">📋</span>
      <span aria-hidden="true" className="text-[11px] leading-none font-extrabold whitespace-nowrap">{t("saved.title")}</span>
      {count > 0 && (
        <span key={count} className="badge-bump absolute -top-2.5 -right-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-1 text-xs leading-none font-extrabold">
          {count}
        </span>
      )}
    </button>
  );
}

const when = (time: number) => {
  const d = new Date(time);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

const small = "rounded-full border-2 border-[#4a3426]/50 bg-white px-2.5 py-1 text-xs font-bold";

function Row({ s, onOpen }: { s: SavedPlan; onOpen: () => void }) {
  const { t, lang, date, period, pace, mode } = useI18n();
  const { status, rename, remove } = useSavedPlans();
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const n = s.plan.days.length;
  return (
    <li className="rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-3">
      {draft === null ? (
        <button type="button" onClick={onOpen} className="block w-full text-left">
          <span className="block font-extrabold break-words">{s.name}</span>
          <span className="block text-xs opacity-60">
            {period(n)} · {t("saved.places", { n: s.plan.days.flat().length })} · {pace(s.plan.intensity)} · {mode(s.plan.mode)}
          </span>
          <span className="block text-xs opacity-60">
            {s.plan.startDate && `${t("saved.departs", { date: lang === "ko" ? s.plan.startDate.replaceAll("-", ".") : t("time.year", { year: s.plan.startDate.slice(0, 4), date: date(s.plan.startDate, 0) }) })} · `}
            {t("saved.savedAt", { date: when(s.savedAt) })}
          </span>
        </button>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await rename(s.id, draft);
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
            aria-label={t("saved.newName")}
            value={draft}
            maxLength={NAME_MAX}
            onChange={(e) => setDraft(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] bg-white px-2 py-1 text-base font-bold"
          />
          <button type="submit" className={small}>{t("saved.ok")}</button>
          <button type="button" onClick={() => setDraft(null)} className={small}>{t("saved.cancel")}</button>
        </form>
      )}
      {failed && <p role="alert" className="mt-1 text-xs font-bold text-[#d64545]">{t(status === "out" || status === "error" ? "saved.renameBlocked" : "account.failed")}</p>}
      {draft === null && (
        <div className="mt-2 flex gap-1.5">
          <button type="button" onClick={onOpen} className="rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1 text-xs font-extrabold">
            {t("saved.view")}
          </button>
          <button type="button" onClick={() => setDraft(s.name)} aria-label={t("saved.renameAria", { name: s.name })} className={small}>
            {t("saved.rename")}
          </button>
          <button
            type="button"
            aria-label={t("saved.deleteAria", { name: s.name })}
            onClick={() => {
              if (window.confirm(t("saved.deleteConfirm", { name: s.name }))) void remove(s.id).then((ok) => setFailed(!ok));
            }}
            className={small}
          >
            {t("saved.delete")}
          </button>
        </div>
      )}
    </li>
  );
}

/** 내 일정: 저장한 일정 목록 (최근에 저장한 것이 위로). covered 면 보고서가 위에 떠 있음 */
type Props = { covered: boolean; logins: LoginProvider[]; loginFailed: boolean; onOpen: (id: string) => void; onClose: () => void };

export default function MyPlansPanel({ covered, logins, loginFailed, onOpen, onClose }: Props) {
  const { t } = useI18n();
  const { list, status } = useSavedPlans();
  useEscape(onClose, !covered);
  useBackClose(onClose);
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/30 sm:items-stretch sm:justify-start" onClick={onClose}>
      <section
        role="dialog"
        aria-label={t("saved.title")}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full flex-col rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-r-3xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">
            📋 {t("saved.title")} <span className="text-sm font-semibold opacity-60">{list.length}/{SAVED_MAX}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10">
            ✕
          </button>
        </div>
        {list.length === 0 && status === "loading" ? null : list.length === 0 ? (
          <p className="mt-6 mb-4 text-center text-sm break-keep opacity-70">
            <Rich text={t("saved.empty")} />
          </p>
        ) : (
          <ul data-scrollbar className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
            {[...list].sort((a, b) => b.savedAt - a.savedAt).map((s) => (
              <Row key={s.id} s={s} onOpen={() => onOpen(s.id)} />
            ))}
          </ul>
        )}
        <AccountBox logins={logins} loginFailed={loginFailed} />
      </section>
    </div>,
    document.body,
  );
}
