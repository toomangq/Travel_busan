/**
 * 일정 계산 (순수 함수, API 호출 없음): 방문 순서를 정하고 하루 한도에 맞춰 날짜를 나눈다.
 * 이동시간은 직선거리로 추정한 값이라 계산·저장에 써도 된다 (카카오 경로 값은 저장 불가).
 */
export type Intensity = "relaxed" | "normal" | "packed";
export type TravelMode = "transit" | "car";
export type Point = { lat: number; lng: number };
export type Stop = Point & { id: string; name: string; x: number; y: number; stay: number; note?: string };
export type Leg = { minutes: number; km: number; walk: boolean };
export type DayPlan = {
  stops: Stop[];
  /** legs[i]: stops[i] 로 가는 이동 (첫 항목은 출발점이 있을 때만) */
  legs: (Leg | null)[];
  /** 마지막 방문지에서 출발점으로 돌아가는 이동 */
  back: Leg | null;
  stayMinutes: number;
  travelMinutes: number;
};

export const DAY_LIMIT: Record<Intensity, { minutes: number; maxStops: number; label: string }> = {
  relaxed: { minutes: 6 * 60, maxStops: 3, label: "여유" },
  normal: { minutes: 9 * 60, maxStops: 5, label: "중간" },
  packed: { minutes: 12 * 60, maxStops: 7, label: "빡빡" },
};

export function distanceKm(a: Point, b: Point) {
  const dx = (a.lng - b.lng) * 91; // 부산 위도 기준
  const dy = (a.lat - b.lat) * 111;
  return Math.hypot(dx, dy);
}

export function estimateLeg(a: Point, b: Point, mode: TravelMode): Leg {
  const km = distanceKm(a, b);
  if (km < 0.8) return { km, walk: true, minutes: Math.max(3, Math.round(((km * 1.3) / 4) * 60)) };
  // 대기·환승(대중교통), 주차(자동차) 시간 + 우회를 감안한 주행
  const minutes = mode === "car" ? 8 + ((km * 1.35) / 25) * 60 : 12 + ((km * 1.4) / 18) * 60;
  return { km, walk: false, minutes: Math.round(minutes) };
}

/** 가까운 곳 잇기 → 2-opt 로 꼬인 구간 풀기. 시작점을 바꿔 가며 가장 짧은 순서를 고름 */
function orderStops(stops: Stop[], mode: TravelMode, origin: Point | null): Stop[] {
  if (stops.length < 3 && !origin) return stops;
  const cost = (a: Point, b: Point) => estimateLeg(a, b, mode).minutes;
  const length = (path: Stop[]) =>
    path.reduce((sum, s, i) => sum + (i ? cost(path[i - 1], s) : origin ? cost(origin, s) : 0), 0);

  let best: Stop[] = stops;
  let bestLength = Infinity;
  for (const first of stops) {
    const rest = stops.filter((s) => s !== first);
    let path = [first];
    while (rest.length) {
      const last = path[path.length - 1];
      let k = 0;
      for (let i = 1; i < rest.length; i++) if (cost(last, rest[i]) < cost(last, rest[k])) k = i;
      path.push(...rest.splice(k, 1));
    }
    let current = length(path);
    for (let improved = true; improved; ) {
      improved = false;
      for (let i = 0; i < path.length - 1; i++) {
        for (let j = i + 1; j < path.length; j++) {
          const next = [...path.slice(0, i), ...path.slice(i, j + 1).reverse(), ...path.slice(j + 1)];
          const len = length(next);
          if (len < current - 0.5) {
            path = next;
            current = len;
            improved = true;
          }
        }
      }
    }
    if (current < bestLength) {
      best = path;
      bestLength = current;
    }
  }
  return best;
}

function buildDay(stops: Stop[], mode: TravelMode, origin: Point | null): DayPlan {
  const legs = stops.map((s, i) => {
    const from = i ? stops[i - 1] : origin;
    return from ? estimateLeg(from, s, mode) : null;
  });
  const back = origin ? estimateLeg(stops[stops.length - 1], origin, mode) : null;
  return {
    stops,
    legs,
    back,
    stayMinutes: stops.reduce((n, s) => n + s.stay, 0),
    travelMinutes: legs.reduce((n, l) => n + (l?.minutes ?? 0), back?.minutes ?? 0),
  };
}

/** 순서를 유지한 채 날짜를 나눔: 날 수가 가장 적게, 그다음 이동이 적고 날마다 고르게 */
export function planTrip(stops: Stop[], intensity: Intensity, mode: TravelMode, origin: Point | null): DayPlan[] {
  if (!stops.length) return [];
  const path = orderStops(stops, mode, origin);
  const limit = DAY_LIMIT[intensity];
  const best: { score: number; from: number }[] = [{ score: 0, from: 0 }];
  for (let end = 1; end <= path.length; end++) {
    best[end] = { score: Infinity, from: end - 1 };
    for (let from = end - 1; from >= 0 && end - from <= limit.maxStops; from--) {
      const day = buildDay(path.slice(from, end), mode, origin);
      const total = day.stayMinutes + day.travelMinutes;
      // 한 곳만으로 하루를 넘기는 곳(테마파크 등)은 그날 하나만 배정
      if (total > limit.minutes && end - from > 1) continue;
      const idle = Math.max(0, limit.minutes - total);
      const score = best[from].score + 1_000_000 + day.travelMinutes * 10 + (idle * idle) / 1000;
      if (score < best[end].score) best[end] = { score, from };
    }
  }
  const days: DayPlan[] = [];
  for (let end = path.length; end > 0; end = best[end].from) days.unshift(buildDay(path.slice(best[end].from, end), mode, origin));
  return days;
}
