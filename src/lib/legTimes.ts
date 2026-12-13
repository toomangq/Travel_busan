/**
 * 카카오 구간 이동시간을 일정 계산에 끼워 넣기 (순수 함수, 조회 함수는 밖에서 받음).
 * 모든 조합을 조회하면 쿼터가 모자라서, 추정값으로 짠 일정에 실제로 들어간 구간만 조회하고 그 값으로 다시 짠다.
 * 카카오 값은 메모리에만 두고 저장하지 않는다. 확인: npm run check:leg-times
 */
import { buildDay, CAR_FACTOR, entryOf, exitOf, CAR_WEEKEND_FACTOR, estimateLeg, roundUp5, TRANSIT_FACTOR, type DayPlan, type LegFn, type Point, type Stop, type TravelMode } from "./itinerary.ts";

export { CAR_FACTOR, CAR_WEEKEND_FACTOR, TRANSIT_FACTOR };

/** 시작 날짜("YYYY-MM-DD")에서 d 일 뒤가 토·일인지. 날짜가 없으면 false */
export function isWeekend(start: string | undefined, d: number) {
  if (!start) return false;
  const [y, m, day] = start.split("-").map(Number);
  const week = new Date(y, m - 1, day + d).getDay();
  return week === 0 || week === 6;
}
/** 조회값으로 다시 짜는 최대 횟수. 그 뒤에는 순서를 그대로 두고 남은 구간만 조회 */
const MAX_ROUNDS = 3;
/** 일정 한 번에 쓰는 최대 조회 수 */
export const MAX_CALLS = 150;
/** 연달아 이만큼 실패하면 (쿼터 초과·키 없음 등) 남은 구간은 추정값 */
const MAX_FAILURES = 5;
const PARALLEL = 4;

/** 조회 키(=/api/route 쿼리) → 카카오 시간(초, 배수 적용 전). null 은 조회 실패 */
export type LegTimes = Map<string, number | null>;
export type Trip = {
  days: DayPlan[];
  ends: { start: Point | null; end: Point | null }[];
  mode: TravelMode;
  /** 날마다 주말 여부 (시작 날짜를 넣은 일정만) */
  weekend?: boolean[];
};
/** 일정을 만드는 함수. leg: 평일·날짜 없음, weekendLeg: 주말인 날에 쓸 구간 시간 */
export type Compute<T extends Trip> = (leg: LegFn, weekendLeg: LegFn) => T;
/** 구간 하나의 카카오 시간(초). 실패하면 null */
export type FetchSeconds = (query: string) => Promise<number | null>;

export const legKey = (a: Point, b: Point, mode: TravelMode) => `mode=${mode}&sy=${a.lat}&sx=${a.lng}&ey=${b.lat}&ex=${b.lng}`;

/** 조회한 구간은 카카오 값(반대 방향 값도 씀), 도보·조회 안 한 구간은 추정값 */
export function kakaoLegFn(times: LegTimes, carFactor = CAR_FACTOR): LegFn {
  return (a, b, mode) => {
    const estimate = estimateLeg(a, b, mode, carFactor);
    if (estimate.walk) return estimate;
    const seconds = times.get(legKey(a, b, mode)) ?? times.get(legKey(b, a, mode));
    if (seconds == null) return estimate;
    const factor = mode === "car" ? carFactor : TRANSIT_FACTOR;
    return { ...estimate, minutes: roundUp5((seconds * factor) / 60), kakao: true };
  };
}

/** 일정에 들어간 구간 중 아직 조회하지 않은 것 (도보 제외) */
export function missingLegs({ days, ends, mode }: Trip, times: LegTimes): string[] {
  const out = new Set<string>();
  days.forEach((day, d) => {
    const path = [ends[d]?.start ?? null, ...day.stops, ends[d]?.end ?? null];
    [...day.legs, day.back].forEach((leg, i) => {
      // back 은 path 의 마지막 두 점 (방문지가 없는 날은 출발 → 도착). 걷기 루트는 종착점에서 나가고 시작점으로 들어옴
      const a = path[i];
      const b = path[i + 1];
      const from = a && exitOf(a as Stop);
      const to = b && entryOf(b as Stop);
      if (!leg || leg.walk || !from || !to) return;
      const key = legKey(from, to, mode);
      if (!times.has(key)) out.add(key);
    });
  });
  return [...out];
}

/**
 * compute(추정·조회값) → 일정에 든 구간 조회 → 다시 compute … 를 새 구간이 없을 때까지.
 * times 에 조회값이 쌓임. 중단되면(signal) 예외
 */
export async function resolveTrip<T extends Trip>(compute: Compute<T>, times: LegTimes, fetchSeconds: FetchSeconds, signal?: AbortSignal): Promise<T> {
  const leg = kakaoLegFn(times);
  const weekendLeg = kakaoLegFn(times, CAR_WEEKEND_FACTOR);
  let calls = 0;
  let failures = 0;
  async function fill(queries: string[]) {
    let next = 0;
    const worker = async () => {
      while (next < queries.length) {
        const query = queries[next++];
        if (calls >= MAX_CALLS || failures >= MAX_FAILURES) {
          times.set(query, null);
          continue;
        }
        calls++;
        const seconds = await fetchSeconds(query);
        signal?.throwIfAborted();
        failures = seconds === null ? failures + 1 : 0;
        times.set(query, seconds);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  }

  let trip = compute(leg, weekendLeg);
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const missing = missingLegs(trip, times);
    if (!missing.length) return trip;
    await fill(missing);
    trip = compute(leg, weekendLeg);
  }
  await fill(missingLegs(trip, times));
  const { ends, mode, weekend } = trip;
  return { ...trip, days: trip.days.map((d, i) => buildDay(d.stops, mode, ends[i].start, ends[i].end, d.mealMinutes, weekend?.[i] ? weekendLeg : leg)) };
}
