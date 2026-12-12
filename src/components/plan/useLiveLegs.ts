"use client";

import { useEffect, useState } from "react";
import type { Point, TravelMode } from "@/lib/itinerary";

/** 대중교통은 대기 시간까지 감안해 검색 시간의 1.3배로 표시 */
export const TRANSIT_FACTOR = 1.3;

export type LiveLeg = { from: Point; to: Point } | null;

/**
 * 보고 있는 날의 구간만 카카오에서 실시간 조회 (분). null 구간(도보 등)은 건너뜀.
 * 결과는 화면에 보여주기만 하고 저장하지 않음: 날을 바꾸면 버리고 다시 조회.
 */
export function useLiveLegs(legs: LiveLeg[], mode: TravelMode) {
  const signature = legs.map((l) => (l ? `sy=${l.from.lat}&sx=${l.from.lng}&ey=${l.to.lat}&ex=${l.to.lng}` : "")).join("|");
  const key = `${mode}:${signature}`;
  // 값이 null 이면 조회 실패 (추정값 표시)
  const [result, setResult] = useState<{ key: string; minutes: Record<number, number | null> }>({ key: "", minutes: {} });

  useEffect(() => {
    const controller = new AbortController();
    signature.split("|").forEach(async (query, i) => {
      if (!query) return;
      let value: number | null = null;
      try {
        const res = await fetch(`/api/route?mode=${mode}&${query}`, { signal: controller.signal });
        const data = await res.json();
        if (res.ok) value = Math.round((data.seconds / 60) * (mode === "transit" ? TRANSIT_FACTOR : 1));
      } catch {
        /* 실패하면 추정값 */
      }
      if (controller.signal.aborted) return;
      setResult((r) => ({ key, minutes: { ...(r.key === key ? r.minutes : {}), [i]: value } }));
    });
    return () => controller.abort();
  }, [key, signature, mode]);

  return result.key === key ? result.minutes : {};
}
