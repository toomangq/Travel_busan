"use client";

import { useState } from "react";
import type { LoginProvider } from "@/auth";
import { useI18n } from "@/i18n/I18nProvider";
import { leave, login, logout, useSavedPlans } from "./useSavedPlans";

const link = "font-bold underline underline-offset-2 disabled:opacity-40";

/** '내 일정' 아래쪽: 로그인 버튼(키가 있을 때만) 또는 로그아웃·탈퇴 */
export default function AccountBox({ logins, loginFailed }: { logins: LoginProvider[]; loginFailed: boolean }) {
  const { t, lang } = useI18n();
  const { status, moved, left, retry } = useSavedPlans();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(loginFailed);
  const run = async (job: () => Promise<boolean>) => {
    setBusy(true);
    setFailed(false);
    const ok = await job();
    setBusy(false);
    setFailed(!ok);
  };
  const privacy = (
    <a href={`/${lang}/privacy`} target="_blank" rel="noreferrer" className={link}>
      {t("privacy.title")}
    </a>
  );
  const alert = failed && (
    <p role="alert" className="text-xs font-bold text-[#d64545]">
      {t(status === "out" ? "account.loginFailed" : "account.failed")}
    </p>
  );

  if (status === "loading") return <p role="status" className="mt-3 text-xs opacity-60">{t("account.loading")}</p>;
  if (status === "error")
    return (
      <p role="alert" className="mt-3 text-xs font-bold break-keep text-[#d64545]">
        {t("account.error")}{" "}
        <button type="button" onClick={() => void retry()} className={link}>
          {t("account.retry")}
        </button>{" · "}
        <button type="button" disabled={busy} onClick={() => void run(logout)} className={link}>
          {t("account.logout")}
        </button>
        {failed && <span className="block">{t("account.failed")}</span>}
      </p>
    );
  if (status === "in")
    return (
      <div className="mt-3 space-y-1.5 text-[11px] break-keep">
        {moved > 0 && <p role="status" className="font-bold text-[#1f6fae]">{t("account.moved", { n: moved })}</p>}
        {left > 0 && <p className="font-bold text-[#8a5300]">{t("account.left", { n: left })}</p>}
        <p className="opacity-60">{t("account.synced")}</p>
        {alert}
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" disabled={busy} onClick={() => void run(logout)} className={link}>
            {t("account.logout")}
          </button>
          <button type="button" disabled={busy} onClick={() => window.confirm(t("account.leaveConfirm")) && void run(leave)} className={link}>
            {t("account.leave")}
          </button>
          {privacy}
        </p>
      </div>
    );
  return (
    <div className="mt-3 space-y-2 text-[11px] break-keep">
      <p className="opacity-60">{t("saved.localOnly")}</p>
      {logins.length > 0 && (
        <>
          <p className="text-xs font-bold">{t("account.invite")}</p>
          {alert}
          {logins.includes("kakao") && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => login("kakao", lang))}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#fee500] px-4 py-2.5 text-sm font-bold text-black/85 active:translate-y-px disabled:opacity-60"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="#000">
                <path d="M12 3.5C6.5 3.5 2 7 2 11.3c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5 0 1 .1 1.5.1 5.5 0 10-3.5 10-7.9S17.5 3.5 12 3.5z" />
              </svg>
              {t("account.kakao")}
            </button>
          )}
          <p>{privacy}</p>
        </>
      )}
    </div>
  );
}
