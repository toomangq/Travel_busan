"use client";

import { useEffect, useMemo, useState } from "react";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import type { Attraction } from "@/types/attraction";
import { useBucket } from "./BucketContext";
import { useRouteSelection } from "../routes/useRouteSelection";

type Props = {
  /** 항목을 누르면 지도에서 그 명소를 열기 */
  onSelect: (a: Attraction) => void;
  /** 지도에 없는 곳을 누르면 핀 카드 열기 */
  onSelectPlace: (id: string) => void;
  /** 담은 곳으로 여행 일정 만들기 */
  onPlan: () => void;
  viewMode: "all" | "bucket";
  /** 지도에 담은 곳만 모아서 보기 */
  onShowOnMap: () => void;
  /** 전체 지도로 돌아가기 */
  onExitView: () => void;
  /** 루트로 묶인 상자의 ✕: 루트 체크를 풀어 루트가 담은 곳을 함께 빼기 */
  onRemoveRoute: (routeId: string) => void;
  /** 전체 비우기 때 루트 체크도 모두 풀기 */
  onClearRoutes: () => void;
};


/** 루트 묶음 상자 색: 걷기 루트는 파랑, 놓칠 수 없는 명소 루트는 초록 (사용자 결정) */
const BOX_COLORS = {
  walking: { box: "border-[#2f8fd8] bg-[#e8f4fd]/70", text: "text-[#1f6fae]", sub: "text-[#1f6fae]/80", close: "text-[#1f6fae] hover:bg-[#2f8fd8]/15" },
  "must-see": { box: "border-[#3f9a4a] bg-[#e9f6e6]/70", text: "text-[#2b7335]", sub: "text-[#2b7335]/80", close: "text-[#2b7335] hover:bg-[#3f9a4a]/15" },
};

/** 내 버킷리스트: 열기 버튼 + 담은 명소만 모아 보는 패널 */
export default function BucketPanel({ onSelect, onSelectPlace, onPlan, viewMode, onShowOnMap, onExitView, onRemoveRoute, onClearRoutes }: Props) {
  const { t, placeType, byId, categories, routeById, routeGroups } = useI18n();
  const { items, ready, remove, clear } = useBucket();
  const { owned } = useRouteSelection();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // 최근에 담은 것이 위로. 데이터에서 사라진 id는 건너뜀
  const list = useMemo(
    () =>
      [...items]
        .sort((x, y) => y.addedAt - x.addedAt)
        .flatMap((i) => {
          const a = byId.get(i.id);
          return a || i.place ? [{ id: i.id, a, place: i.place }] : [];
        }),
    [items, byId],
  );

  // 걷기 루트 등으로 함께 담긴 곳은 루트별 상자 하나로 (가장 최근에 담긴 자리에). 나머지는 한 줄씩
  const rows = useMemo(() => {
    const routeOf = new Map<string, string>();
    for (const [routeId, ids] of owned) for (const id of ids) routeOf.set(id, routeId);
    const done = new Set<string>();
    type Row = { kind: "item"; item: (typeof list)[number] } | { kind: "route"; routeId: string; stops: Attraction[] };
    const out: Row[] = [];
    for (const item of list) {
      const routeId = routeOf.get(item.id);
      if (!routeId || !item.a) {
        out.push({ kind: "item", item });
      } else if (!done.has(routeId)) {
        done.add(routeId);
        out.push({ kind: "route", routeId, stops: (owned.get(routeId) ?? []).flatMap((id) => byId.get(id) ?? []) });
      }
    }
    return out;
  }, [list, owned, byId]);

  const count = ready ? items.length : 0;

  const clearAll = () => {
    if (!window.confirm(t("bucket.clearConfirm"))) return;
    clear();
    onClearRoutes();
    if (viewMode === "bucket") onExitView(); // 모아 보던 중이면 빈 지도가 남지 않게
  };

  /** 앱 명소 한 줄. removable=false 면 ✕ 없음 (루트 상자 안: 함께 움직임) */
  const attractionRow = (a: Attraction, removable: boolean) => {
    const cat = categories[a.category];
    return (
      <li key={a.id} className="flex items-center gap-2 rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onSelect(a);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {a.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#4a3426] object-cover" />
          ) : (
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-xl" style={{ backgroundColor: cat.color }} aria-hidden="true">
              {cat.icon}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate font-bold">{a.name}</span>
            <span className="block truncate text-xs opacity-60">{cat.label}</span>
          </span>
        </button>
        {removable && (
          <button
            type="button"
            onClick={() => remove(a.id)}
            aria-label={t("bucket.removeItem", { name: a.name })}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm hover:bg-[#e85d5d]/15"
          >
            ✕
          </button>
        )}
      </li>
    );
  };

  return (
    <>
      <div className="relative mb-1">
        {/* 핵심 기능이라 확대·축소 버튼보다 크고 진하게, 이름표를 붙임 */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("bucket.open", { n: count })}
          title={t("bucket.title")}
          className={`relative flex h-16 w-14 flex-col items-center justify-center gap-1 rounded-2xl border-[3px] border-[#4a3426] bg-[#2477c9] text-white shadow-[3px_4px_0_#4a3426] transition active:translate-y-0.5 active:shadow-[2px_2px_0_#4a3426] ${
            viewMode === "bucket" ? "ring-4 ring-[#ffd166]" : "ring-2 ring-[#fffaf0]"
          }`}
        >
          <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-[#fffaf0] text-2xl leading-none">🧳</span>
          <span aria-hidden="true" className="text-[11px] leading-none font-extrabold whitespace-nowrap">{t("bucket.short")}</span>
          {/* key 가 바뀌면 다시 그려져, 담은 수가 달라질 때마다 한 번 튐 */}
          <span
            key={count}
            className={`absolute -top-2.5 -right-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-1 text-xs leading-none font-extrabold text-[#4a3426] ${count ? "badge-bump" : ""}`}
          >
            {count}
          </span>
        </button>
        {viewMode === "bucket" && (
          <button
            type="button"
            onClick={onExitView}
            className="absolute top-1/2 right-full z-30 mr-2 -translate-y-1/2 rounded-full border-2 border-[#4a3426] bg-[#fffaf0] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[#4a3426] shadow-[2px_2px_0_#4a3426] active:translate-y-px"
          >
            {t("bucket.exitView")}
          </button>
        )}
      </div>
      {/* 패널을 열지 않고 바로 비우기. 담은 곳이 있을 때만. 가로 중심은 아래 + 버튼에 맞춤 */}
      {count > 0 && (
        <button
          type="button"
          onClick={clearAll}
          aria-label={t("bucket.clearAria")}
          title={t("bucket.clear")}
          className="mr-1.5 mb-1 grid h-8 w-8 place-items-center rounded-full border-2 border-[#4a3426] bg-[#fffaf0] text-[#4a3426] shadow-[2px_2px_0_#4a3426] transition active:translate-y-px max-[480px]:mr-1"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
          </svg>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/30 sm:items-stretch sm:justify-start" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-label={t("bucket.title")}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80dvh] w-full flex-col rounded-t-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] p-4 text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-r-3xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">
                🧳 {t("bucket.title")}{" "}
                <span className="text-sm font-semibold opacity-60">
                  {list.length}/{BUCKET_MAX}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("common.close")}
                className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold hover:bg-[#4a3426]/10"
              >
                ✕
              </button>
            </div>

            {list.length === 0 ? (
              <p className="mt-6 mb-4 text-center text-sm break-keep opacity-70">
                <Rich text={t("bucket.empty")} />
              </p>
            ) : (
              <ul data-scrollbar className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
                {rows.map((row) => {
                  if (row.kind === "route") {
                    const route = routeById.get(row.routeId);
                    const group = routeGroups.find((g) => g.id === route?.group);
                    const title = route?.title ?? t("route.suggested");
                    const color = BOX_COLORS[route?.group ?? "walking"];
                    return (
                      <li key={`route:${row.routeId}`}>
                        {/* 루트로 함께 담긴 곳: 점선 상자로 묶음 (함께 움직임 — 루트 체크를 풀면 같이 빠짐) */}
                        <section aria-label={t("bucket.routeBox", { title })} className={`rounded-3xl border-[2.5px] border-dashed p-2 ${color.box}`}>
                          <div className="flex items-start gap-2 px-1 pb-1.5">
                            <div className="min-w-0 flex-1">
                              <p className={`truncate text-xs font-extrabold ${color.text}`}>
                                <span aria-hidden="true">{group?.icon ?? "🧭"}</span> {title}
                              </p>
                              <p className={`text-[11px] leading-snug ${color.sub}`}>{t("bucket.routeBoxNote")}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveRoute(row.routeId)}
                              aria-label={t("bucket.removeRoute", { title })}
                              title={t("bucket.removeRouteShort")}
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm ${color.close}`}
                            >
                              ✕
                            </button>
                          </div>
                          <ul className="space-y-2">{row.stops.map((a) => attractionRow(a, false))}</ul>
                        </section>
                      </li>
                    );
                  }
                  const { id, a, place } = row.item;
                  if (!a) {
                    return (
                      <li key={id} className="flex items-center gap-2 rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onSelectPlace(id);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          {place!.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={place!.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#4a3426] object-cover" />
                          ) : (
                            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#ffd166]/50 text-xl" aria-hidden="true">
                              📍
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate font-bold">{place!.name}</span>
                            <span className="block truncate text-xs opacity-60">{placeType(place!.type)}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(id)}
                          aria-label={t("bucket.removeItem", { name: place!.name })}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm hover:bg-[#e85d5d]/15"
                        >
                          ✕
                        </button>
                      </li>
                    );
                  }
                  return attractionRow(a, true);
                })}
              </ul>
            )}

            {list.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onPlan();
                  }}
                  className="mt-3 w-full rounded-full border-2 border-[#4a3426] bg-[#2477c9] px-4 py-2 text-sm font-extrabold text-white shadow-[2px_2px_0_#4a3426] active:translate-y-px"
                >
                  {t("bucket.plan")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onShowOnMap();
                  }}
                  className="mt-3 w-full rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-4 py-2 text-sm font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px"
                >
                  {t("bucket.showOnMap")}
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-3 self-end text-xs underline decoration-dotted underline-offset-2 opacity-60 hover:opacity-100"
                >
                  {t("bucket.clear")}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
