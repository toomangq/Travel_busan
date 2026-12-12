"use client";

import { useEffect, useMemo, useState } from "react";
import { CAR_WEEKEND_FACTOR, kakaoLegFn, missingLegs, resolveTrip, type Compute, type LegTimes, type Trip } from "@/lib/legTimes";

/**
 * compute 로 만든 일정을 카카오 이동시간으로 맞춤. compute 가 null 이면 일정 화면이 닫힌 것.
 * 조회값은 일정 화면이 열려 있는 동안 메모리에만 두고 닫으면 버림.
 */
export default function useKakaoTrip<T extends Trip>(compute: Compute<T> | null) {
  const [times] = useState<LegTimes>(() => new Map());
  const leg = useMemo(() => kakaoLegFn(times), [times]);
  const weekendLeg = useMemo(() => kakaoLegFn(times, CAR_WEEKEND_FACTOR), [times]);
  // 이미 조회한 값만으로 만든 일정. 빠진 구간이 없으면 그대로 씀
  const first = useMemo(() => {
    if (!compute) return null;
    const trip = compute(leg, weekendLeg);
    return { trip, complete: missingLegs(trip, times).length === 0 };
  }, [compute, leg, weekendLeg, times]);
  const [resolved, setResolved] = useState<{ compute: Compute<T>; trip: T } | null>(null);

  useEffect(() => {
    if (!compute) {
      times.clear();
      return;
    }
    if (first?.complete) return;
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
    resolveTrip(compute, times, fetchSeconds, controller.signal)
      .then((trip) => setResolved({ compute, trip }))
      .catch((e) => {
        if (!controller.signal.aborted) console.error(e);
      });
    return () => controller.abort();
  }, [compute, first, times]);

  const done = resolved && resolved.compute === compute ? resolved.trip : null;
  return { trip: done ?? first?.trip ?? null, loading: !!first && !first.complete && !done, leg };
}
