"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages/ko";
import { searchAttractions } from "@/lib/attractionSearch";
import type { Attraction } from "@/types/attraction";
import type { Place } from "@/types/place";
import { FEATURED_COLOR } from "../map/AttractionLayer";
import PlaceResults from "./PlaceResults";

type Props = {
  onSelect: (a: Attraction) => void;
  /** 모바일에서 숨김 (일정 시트를 펼쳤을 때: 위쪽에 남는 지도 띠를 눌러 시트를 접을 수 있게) */
  hideOnMobile?: boolean;
};

/** 주소에서 구·군 이름 ("부산 해운대구 …" → "해운대구") */
function districtOf(address?: string) {
  return address?.match(/\S+[구군](?=\s|$)/)?.[0] ?? null;
}

type Remote = { q: string; places?: Place[]; korean?: boolean; error?: MessageKey };

/** 명소 이름 검색창. 165곳은 브라우저가 바로 찾고, 그 밖의 곳은 버튼을 눌러 TourAPI에서 찾음 */
export default function AttractionSearch({ onSelect, hideOnMobile = false }: Props) {
  const { t, lang, attractions, categories, district } = useI18n();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const hits = useMemo(() => searchAttractions(query, attractions, 8, lang), [query, attractions, lang]);
  const q = query.trim();
  const showList = open && q !== "";

  const [remote, setRemote] = useState<Remote | null>(null);
  const latest = useRef("");
  const current = remote?.q === q ? remote : null;
  const loading = current !== null && !current.places && !current.error;

  const searchMore = async () => {
    if (q.length < 2 || loading) return;
    latest.current = q;
    setRemote({ q });
    let next: Remote;
    try {
      const res = await fetch(`/api/places?lang=${lang}&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      next = res.ok ? { q, places: data.places, korean: lang !== "ko" && data.korean } : { q, error: data.code ?? "error.places" };
    } catch {
      next = { q, error: "error.network" };
    }
    if (latest.current === q) setRemote(next); // 늦게 온 이전 검색 결과는 버림
  };

  const choose = (a: Attraction) => {
    setQuery(a.name);
    setOpen(false);
    inputRef.current?.blur(); // 모바일 키보드를 내려 카드가 가려지지 않게
    onSelect(a);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return; // 한글 조합 중 Enter·화살표는 입력기 몫
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!showList) return setOpen(true);
      if (hits.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      const hit = hits[active];
      if (showList && hit) {
        e.preventDefault();
        choose(hit.attraction);
      } else if (showList) {
        e.preventDefault();
        void searchMore();
      }
    } else if (e.key === "Escape") {
      if (showList) setOpen(false);
      else if (query) setQuery("");
      else inputRef.current?.blur();
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className={`absolute inset-x-0 top-0 z-30 ${hideOnMobile ? "max-sm:invisible" : ""}`}>
      <div className="flex items-center gap-2 rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-3 shadow-[3px_4px_0_#4a3426]">
        <span aria-hidden="true" className="text-lg text-[#4a3426]/70">
          ⌕
        </span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label={t("search.aria")}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && hits[active] ? optionId(active) : undefined}
          placeholder={t("search.placeholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          enterKeyHint="search"
          className="h-11 min-w-0 flex-1 bg-transparent text-base font-semibold text-[#3b2a1e] outline-none placeholder:font-medium placeholder:text-[#4a3426]/45 max-[480px]:h-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label={t("search.clear")}
            onMouseDown={(e) => e.preventDefault()} // 입력창 포커스 유지
            onClick={() => {
              setQuery("");
              setActive(0);
              inputRef.current?.focus();
            }}
            className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold text-[#4a3426] hover:bg-[#4a3426]/10"
          >
            ✕
          </button>
        )}
      </div>

      {showList && (
        <div
          key={q} // 검색어가 바뀌면 목록 스크롤을 맨 위로
          onMouseDown={(e) => e.preventDefault()} // 누르기 전에 입력창 blur로 목록이 닫히지 않게
          data-scrollbar
          className="mt-2 max-h-[min(22rem,calc(100dvh-12rem))] overflow-y-auto rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] py-1.5 shadow-[3px_4px_0_#4a3426]"
        >
        {q.length >= 2 && (
          <div className="mb-1 border-b-2 border-dashed border-[#4a3426]/25 pb-1.5">
            {current?.places ? (
              current.places.length > 0 ? (
                <PlaceResults places={current.places} korean={current.korean} onSelect={choose} />
              ) : (
                <p className="px-3 py-1.5 text-sm text-[#4a3426]/70">{t("search.moreNone", { q })}</p>
              )
            ) : (
              <>
                {current?.error && <p className="px-3 py-1 text-xs text-[#e85d5d]">{t(current.error)}</p>}
                <button
                  type="button"
                  onClick={searchMore}
                  disabled={loading}
                  className="block w-full px-3 py-2 text-left text-sm font-extrabold text-[#4a3426] hover:bg-[#ffd166]/45 disabled:opacity-60"
                >
                  {loading ? t("search.searching") : t("search.more", { q })}
                </button>
              </>
            )}
          </div>
        )}
        <ul id={listId} role="listbox" aria-label={t("search.results")}>
          {hits.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-[#4a3426]/70" role="presentation">
              {t("search.none", { q })}
            </li>
          )}
          {hits.map(({ attraction: a, range }, i) => {
            const cat = categories[a.category];
            const gu = districtOf(a.ko?.address ?? a.address);
            return (
              <li
                key={a.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                onClick={() => choose(a)}
                onMouseMove={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 ${i === active ? "bg-[#ffd166]/45" : ""}`}
              >
                <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border-2 border-[#4a3426]" style={{ backgroundColor: cat.color }} />
                <span className="min-w-0 flex-1">
                  <span
                    className="block truncate text-[15px] font-semibold text-[#3b2a1e]"
                    style={a.featured ? { color: FEATURED_COLOR } : undefined}
                  >
                    {range ? (
                      <>
                        {a.name.slice(0, range[0])}
                        <mark className="bg-transparent font-extrabold text-inherit underline decoration-[#ffd166] decoration-4 underline-offset-[-1px]">
                          {a.name.slice(range[0], range[1])}
                        </mark>
                        {a.name.slice(range[1])}
                      </>
                    ) : (
                      a.name
                    )}
                    {a.featured && (
                      <span className="ml-1 text-xs text-[#f5a623]" aria-label={t("card.featured")}>
                        ★
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-[#4a3426]/60">
                    {cat.label}
                    {gu && ` · ${district(gu)}`}
                  </span>
                </span>
                {/* 나중에 '담기' 버튼이 들어갈 자리 */}
              </li>
            );
          })}
        </ul>
        </div>
      )}
    </div>
  );
}
