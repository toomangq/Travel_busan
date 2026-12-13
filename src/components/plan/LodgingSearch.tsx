"use client";

import { useState } from "react";

type Result = { name: string; address: string; district: string; lodging: boolean };

/**
 * 숙소 이름으로 구·군 찾기. 카카오 결과는 이 화면에서만 보여 주고,
 * 고르면 구·군 이름만 넘긴다 (숙소 이름·주소는 저장하지 않음)
 */
export default function LodgingSearch({ onPick, compact }: { onPick: (district: string) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return setError("2글자 이상 입력해 주세요");
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/lodging?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults(data.results);
    } catch (err) {
      setResults(null);
      setError(err instanceof Error && err.message ? err.message : "숙소를 찾지 못했어요");
    } finally {
      setLoading(false);
    }
  }

  function close() {
    setOpen(false);
    setQ("");
    setResults(null);
    setError("");
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 self-start text-[11px] font-bold underline opacity-70">
        {compact ? "🔎 숙소 이름으로 찾기" : "숙소가 어느 구인지 모르겠어요 → 숙소 이름으로 찾기"}
      </button>
    );

  return (
    <div className="mt-1.5 rounded-2xl border-2 border-[#4a3426]/30 bg-white/60 p-2">
      <form onSubmit={search} className="flex gap-1.5">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="숙소 이름 (예: 해운대 OO호텔)"
          aria-label="숙소 이름"
          className="min-w-0 flex-1 rounded-xl border-2 border-[#4a3426] bg-white px-2 py-1 text-xs"
        />
        <button type="submit" disabled={loading} className="shrink-0 rounded-xl border-2 border-[#4a3426] bg-[#ffd166] px-2 py-1 text-xs font-extrabold">
          {loading ? "찾는 중" : "찾기"}
        </button>
        <button type="button" onClick={close} aria-label="숙소 찾기 닫기" className="shrink-0 px-1 text-xs font-bold">
          ✕
        </button>
      </form>
      {error && <p className="mt-1 text-[11px] text-[#d64545]">{error}</p>}
      {results && results.length === 0 && <p className="mt-1 text-[11px] opacity-70">부산에서 찾지 못했어요. 이름을 줄이거나 지역명을 붙여 보세요.</p>}
      {results && results.length > 0 && (
        <ul data-scrollbar className="mt-1 max-h-40 overflow-y-auto">
          {results.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onPick(r.district);
                  close();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-1.5 py-1 text-left hover:bg-[#ffd166]/40"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold">{r.lodging && "🏨 "}{r.name}</span>
                  <span className="block truncate text-[10px] opacity-60">{r.address}</span>
                </span>
                <span className="shrink-0 rounded-full bg-[#4a3426] px-2 py-0.5 text-[10px] font-extrabold text-white">{r.district}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-[10px] opacity-50">카카오 장소 검색 결과예요. 고르면 구·군만 선택되고 숙소 이름은 저장하지 않아요.</p>
    </div>
  );
}
