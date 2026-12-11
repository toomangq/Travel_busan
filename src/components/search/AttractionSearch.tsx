"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ATTRACTIONS } from "@/data/attractions";
import { CATEGORY_BY_ID } from "@/data/categories";
import { searchAttractions } from "@/lib/attractionSearch";
import type { Attraction } from "@/types/attraction";
import { FEATURED_COLOR } from "../map/AttractionLayer";

type Props = {
  onSelect: (a: Attraction) => void;
};

/** 주소에서 구·군 이름 ("부산 해운대구 …" → "해운대구") */
function districtOf(address?: string) {
  return address?.match(/\S+[구군](?=\s|$)/)?.[0] ?? null;
}

/** 명소 이름 검색창 (165곳 안에서 브라우저가 바로 찾음) */
export default function AttractionSearch({ onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const hits = useMemo(() => searchAttractions(query, ATTRACTIONS), [query]);
  const showList = open && query.trim() !== "";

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
      }
    } else if (e.key === "Escape") {
      if (showList) setOpen(false);
      else if (query) setQuery("");
      else inputRef.current?.blur();
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div className="absolute inset-x-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+3rem)] z-30 sm:inset-x-auto sm:right-3 sm:top-[max(0.75rem,env(safe-area-inset-top))] sm:w-80 max-[480px]:inset-x-2 max-[480px]:top-[calc(max(0.5rem,env(safe-area-inset-top))+2.75rem)]">
      <div className="flex items-center gap-2 rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-3 shadow-[3px_4px_0_#4a3426]">
        <span aria-hidden="true" className="text-lg text-[#4a3426]/70">
          ⌕
        </span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="명소 이름 검색"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && hits[active] ? optionId(active) : undefined}
          placeholder="명소 이름 검색 (초성도 돼요)"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          enterKeyHint="search"
          className="h-11 min-w-0 flex-1 bg-transparent text-base font-semibold text-[#3b2a1e] outline-none placeholder:font-medium placeholder:text-[#4a3426]/45 max-[480px]:h-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="검색어 지우기"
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
        <ul
          id={listId}
          role="listbox"
          aria-label="검색 결과"
          className="mt-2 max-h-[min(22rem,calc(100dvh-12rem))] overflow-y-auto rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] py-1.5 shadow-[3px_4px_0_#4a3426]"
        >
          {hits.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-[#4a3426]/70" role="presentation">
              ‘{query.trim()}’에 맞는 명소가 없어요
            </li>
          )}
          {hits.map(({ attraction: a, range }, i) => {
            const cat = CATEGORY_BY_ID[a.category];
            const district = districtOf(a.address);
            return (
              <li
                key={a.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} // 선택 전에 입력창 blur로 목록이 닫히지 않게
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
                      <span className="ml-1 text-xs text-[#f5a623]" aria-label="주요 명소">
                        ★
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-[#4a3426]/60">
                    {cat.label}
                    {district && ` · ${district}`}
                  </span>
                </span>
                {/* 나중에 '담기' 버튼이 들어갈 자리 */}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
