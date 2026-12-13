"use client";

import { useEffect, useMemo, useState } from "react";
import { CAR_WEEKEND_FACTOR, kakaoLegFn, resolveTrip, type Compute, type LegTimes, type Trip } from "@/lib/legTimes";

/**
 * compute 로 만든 일정을 보여 줌. compute 가 null 이면 일정 화면이 닫힌 것.
 * 기본은 직선거리 추정값이고, apply(버튼)를 눌렀을 때만 지금 일정의 구간을 카카오에서 조회해 다시 맞춤.
 * 조회값은 일정 화면이 열려 있는 동안 메모리에만 두고 닫으면 버림.
 */
export default function useKakaoTrip<T extends Trip>(compute: Compute<T> | null) {
  const [times] = useState<LegTimes>(() => new Map());
  const leg = useMemo(() => kakaoLegFn(times), [times]);
  const weekendLeg = useMemo(() => kakaoLegFn(times, CAR_WEEKEND_FACTOR), [times]);
  // 이미 조회한 값(없으면 추정값)으로 만든 일정
  const first = useMemo(() => (compute ? compute(leg, weekendLeg) : null), [compute, leg, weekendLeg]);
  /** 버튼을 누른 일정. 누를 때마다 새 객체 */
  const [request, setRequest] = useState<{ compute: Compute<T> } | null>(null);
  const [resolved, setResolved] = useState<{ request: { compute: Compute<T> }; trip: T } | null>(null);

  useEffect(() => {
    if (!compute) times.clear();
  }, [compute, times]);

  useEffect(() => {
    // 누른 뒤 담은 곳·설정이 바뀌면 그 조회는 중단 (다시 눌러야 함)
    if (!request || request.compute !== compute) return;
    const controller = new AbortController();
    const fetchSeconds = async (query: string) => {
      try {
        const res = await fetch(`/api/route?${query}`, { signal: controller.signal });
        const data = await res.json();
        return res.ok && typeof data.seconds === "number" ? (data.seconds as number) : null;
      } catch {
        return null; // 실패하면 추정값
      }
    };
    resolveTrip(request.compute, times, fetchSeconds, controller.signal)
      .then((trip) => setResolved({ request, trip }))
      .catch((e) => {
        if (!controller.signal.aborted) console.error(e);
      });
    return () => controller.abort();
  }, [request, compute, times]);

  const done = resolved && resolved.request.compute === compute ? resolved : null;
  const trip = done?.trip ?? first;
  const loading = !!request && request.compute === compute && done?.request !== request;
  /** 추정값인 구간(도보 제외)이 남아 있음 → 버튼을 보여 줌 */
  const pending = !!trip && trip.days.some((d) => [...d.legs, d.back].some((l) => l && !l.walk && !l.kakao));
  const apply = () => {
    if (!compute) return;
    for (const [key, value] of times) if (value === null) times.delete(key); // 실패한 구간은 다시 시도
    setRequest({ compute });
  };
  return { trip, loading, pending, failed: pending && !!done, apply, leg };
}
