"use client";

import { useEffect, useRef, useState } from "react";
import { ROUTE_BY_ID, type Route } from "@/data/routes";
import { useI18n } from "@/i18n/I18nProvider";
import { blockedReason } from "@/lib/routeStorage";
import GalmetgilViewer from "@/components/galmetgil/GalmetgilViewer";

type Props = {
  /** 체크한 루트 id */
  checked: Set<string>;
  onToggle: (id: string, on: boolean) => void;
  /** 루트 이름을 누름 → 루트 카드 열기 (체크 상태는 그대로) */
  onOpenRoute: (r: Route) => void;
  /** 체크·해제 때 버킷리스트에 담고 뺀 결과 안내 (그 루트 아래에 표시) */
  notice: { routeId: string; text: string; key: number; warn?: boolean } | null;
  /** 일정 시트가 열려 있으면 버튼을 숨김 (모바일에서 겹치지 않게) */
  hidden?: boolean;
  /** 목록 열림 (루트 카드의 ✕ 로 목록에 돌아오도록 BusanMap 이 관리) */
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** 메인 화면 '추천 루트' 버튼 + 분류별 루트 목록. 체크박스 = 버킷리스트에 담기·빼기, 이름 = 루트 카드 열기 (사용자 결정) */
export default function RoutePanel({ checked, onToggle, onOpenRoute, notice, hidden, open, onOpenChange: setOpen }: Props) {
  const { t, routes, routeGroups } = useI18n();
  const boxRef = useRef<HTMLDivElement>(null);
  /** 펼친 분류 id (처음에는 모두 접힘. 목록을 닫았다 열어도 유지) */
  /** 갈맷길 전체 지도(Galmetgil.pdf 1페이지) 창 — 닫으면 루트 목록으로 돌아옴 */
  const [galmetgil, setGalmetgil] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set<string>());
  const toggleGroup = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // 패널 밖(지도 등)을 누르면 닫음
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, setOpen]);

  const viewer = galmetgil && (
    <GalmetgilViewer
      onClose={() => {
        setGalmetgil(false);
        setOpen(true);
      }}
    />
  );

  // 뷰어는 hidden 이 바뀌어도 같은 자리(Fragment 둘째 칸)에 있어야 상태(확대·표식 안내)가 유지됨
  return (
    <>
      {hidden ? null : (
        <div ref={boxRef} className="absolute top-3 left-3 z-20 max-[480px]:top-2 max-[480px]:left-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? "route-panel" : undefined}
            onClick={() => setOpen(!open)}
            className={`inline-flex h-12 items-center gap-1.5 rounded-2xl border-[3px] border-[#4a3426] bg-[#2477c9] px-4 text-base font-extrabold text-white shadow-[3px_4px_0_#4a3426] transition active:translate-y-0.5 active:shadow-[2px_2px_0_#4a3426] ${
              open || checked.size ? "ring-4 ring-[#ffd166]" : "ring-2 ring-[#fffaf0]"
            }`}
          >
            <span aria-hidden="true" className="text-xl leading-none">🧭</span>
            {t("route.suggested")}
            {checked.size > 0 && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-1 text-xs leading-none text-[#4a3426]">{checked.size}</span>
            )}
          </button>

          {open && (
            <div
              id="route-panel"
              role="region"
              aria-label={t("route.suggested")}
              data-scrollbar
              className="map-pop mt-2 max-h-[calc(100dvh-12rem)] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-3 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426]"
            >
              {routeGroups.map((g) => {
                const list = routes.filter((r) => r.group === g.id);
                const isOpen = expanded.has(g.id);
                return (
                  <section key={g.id} className="rounded-2xl p-2 [&+&]:mt-1 [&+&]:border-t-2 [&+&]:border-dashed [&+&]:border-[#4a3426]/15">
                    <h3 className="text-sm font-extrabold">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleGroup(g.id)}
                        className="flex w-full cursor-pointer items-center gap-1.5 rounded-xl py-1 text-left"
                      >
                        <span aria-hidden="true">{g.icon}</span>
                        {g.label}
                        <span aria-hidden="true" className={`ml-auto pl-1 text-[10px] opacity-60 transition-transform ${isOpen ? "rotate-180" : ""}`}>
                          ▼
                        </span>
                      </button>
                    </h3>
                    {!isOpen ? null : list.length === 0 ? (
                      <p className="mt-1.5 pl-6 text-xs opacity-60">{t("route.soon")}</p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {list.map((r) => {
                          // 함께 담을 수 없는 루트는 회색. 눌러서 이유를 알 수 있게 disabled 는 쓰지 않음
                          const blocked = !!blockedReason(checked, r.id, ROUTE_BY_ID);
                          return (
                          <li key={r.id}>
                            <div className="flex items-start rounded-xl text-sm leading-snug hover:bg-[#4a3426]/5">
                              {/* 체크박스 둘레까지 눌리게 (이름과는 따로) */}
                              <label className={`flex shrink-0 py-1.5 pr-2 pl-1.5 ${blocked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                                <input
                                  type="checkbox"
                                  checked={checked.has(r.id)}
                                  onChange={(e) => onToggle(r.id, e.target.checked)}
                                  aria-label={t("route.addAria", { title: r.title })}
                                  aria-disabled={blocked || undefined}
                                  className={`mt-0.5 h-4 w-4 ${blocked ? "cursor-not-allowed appearance-none rounded-[3px] border border-gray-400 bg-gray-300" : "cursor-pointer"}`}
                                  style={{ accentColor: r.color }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  // 루트 카드와 겹치지 않게 목록은 닫음 (카드의 ✕ 로 돌아옴)
                                  setOpen(false);
                                  onOpenRoute(r);
                                }}
                                title={t("route.details")}
                                className="flex min-w-0 flex-1 cursor-pointer items-start gap-1 py-1.5 pr-1.5 text-left"
                              >
                                <span className={`break-keep ${blocked ? "text-gray-400" : ""}`}>{r.title}</span>
                                <span aria-hidden="true" className="ml-auto pl-1 font-bold opacity-40">›</span>
                              </button>
                            </div>
                            {notice?.routeId === r.id && (
                              <p
                                key={notice.key}
                                role="status"
                                className={`hint-bubble hint-bubble-short mx-1.5 mb-1 rounded-xl px-2 py-1 text-[11px] font-bold leading-snug break-keep ${notice.warn ? "bg-[#fff3c4] text-[#8a5300]" : "bg-[#e6f6f3] text-[#0b6e60]"}`}
                              >
                                {notice.text}
                              </p>
                            )}
                          </li>
                          );
                        })}
                      </ul>
                    )}
                    {isOpen && g.id === "walking" && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setGalmetgil(true);
                        }}
                        className="mt-2 flex w-full cursor-pointer items-center gap-1.5 rounded-xl border border-[#4a3426]/15 bg-[#4a3426]/5 px-2 py-1 text-left text-xs font-semibold text-[#3b2a1e]/70 hover:bg-[#4a3426]/10"
                      >
                        <span aria-hidden="true">🗺</span>
                        <span className="break-keep">
                          {t("trail.open")} <span className="text-xs font-normal whitespace-nowrap opacity-80">{t("trail.viewOnly")}</span>
                        </span>
                        <span aria-hidden="true" className="ml-auto text-xs opacity-70">
                          ↗
                        </span>
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
      {viewer}
    </>
  );
}
