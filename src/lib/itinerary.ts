/**
 * 일정 계산 (순수 함수, API 호출 없음): 방문지를 날짜별로 나누고 하루 안 순서를 정한다.
 * 구간 이동시간은 LegFn 으로 받음: 기본은 직선거리 추정, 화면은 카카오 조회값을 끼워 넣음 (legTimes.ts, 저장 불가).
 * 설계와 측정: .omc/plans/itinerary-optimization.md, 확인: npm run check:itinerary
 */
export type Intensity = "relaxed" | "normal" | "packed";
export type TravelMode = "transit" | "car";
export type Point = { lat: number; lng: number };
export type Stop = Point & {
  id: string;
  name: string;
  x: number;
  y: number;
  stay: number;
  note?: string;
  /** 생활권(동네). 같은 날에 묶는 기준 */
  zone?: string;
};
/** kakao: 분 값이 카카오 조회값 (없으면 직선거리 추정) */
export type Leg = { minutes: number; km: number; walk: boolean; kakao?: boolean };
/** 구간 이동시간을 정하는 함수 */
export type LegFn = (a: Point, b: Point, mode: TravelMode) => Leg;
export type DayPlan = {
  stops: Stop[];
  /** legs[i]: stops[i] 로 가는 이동 (첫 항목은 출발점이 있을 때만) */
  legs: (Leg | null)[];
  /** 마지막 방문지에서 출발점으로 돌아가는 이동 */
  back: Leg | null;
  stayMinutes: number;
  travelMinutes: number;
  /** 하루 한도 안에 미리 잡아 둔 식사 시간 (점심+저녁, 아침 제외) */
  mealMinutes: number;
};

/**
 * 여행 Style별 하루 기준. minutes 는 식사를 포함한 하루 전체 (사용자 결정 2026-12-12):
 * 점심·저녁 합계 여유 180분, 중간 150분, 빽빽 120분. 관람+이동에 쓸 수 있는 시간 = minutes - meals.
 */
export const DAY_LIMIT: Record<Intensity, { minutes: number; maxStops: number; meals: number; label: string }> = {
  relaxed: { minutes: 9.5 * 60, maxStops: 5, meals: 180, label: "여유" },
  normal: { minutes: 11 * 60, maxStops: 8, meals: 150, label: "중간" },
  packed: { minutes: 14 * 60, maxStops: 11, meals: 120, label: "빡빡" },
};

/**
 * 점수 가중치 (모두 "이동 몇 분과 같은 무게"인지로 적음).
 * balance: 목표 채움에서 10%p 벗어날 때 (제곱으로 커짐), under: 최소 채움보다 1%p 모자랄 때,
 * zone: 하루에 동네 하나를 더 들를 때, longLeg: 한 번 이동이 longLegMin 분을 넘는 1분마다
 */
const WEIGHTS: Record<Intensity, { balance: number; minFill: number; under: number; zone: number; longLegMin: number; longLeg: number }> = {
  relaxed: { balance: 15, minFill: 0.6, under: 6, zone: 25, longLegMin: 40, longLeg: 1 },
  normal: { balance: 10, minFill: 0.65, under: 4, zone: 15, longLegMin: 60, longLeg: 0.5 },
  packed: { balance: 6, minFill: 0.7, under: 3, zone: 5, longLegMin: Infinity, longLeg: 0 },
};

export function distanceKm(a: Point, b: Point) {
  const dx = (a.lng - b.lng) * 91; // 부산 위도 기준
  const dy = (a.lat - b.lat) * 111;
  return Math.hypot(dx, dy);
}

/** 자동차 시간 배수: 평일(날짜 미정 포함) 1.2, 토·일 1.5 (사용자 결정) */
export const CAR_FACTOR = 1.2;
export const CAR_WEEKEND_FACTOR = 1.5;

/** 대중교통은 대기 시간까지 감안해 1.15배 (사용자 결정) */
export const TRANSIT_FACTOR = 1.15;

/** 모든 이동시간(도보 포함)은 5분 단위로 올림 (12분 → 15분). 1e-9: 소수 계산 오차로 10분이 15분이 되지 않게 */
export const roundUp5 = (minutes: number) => Math.ceil(minutes / 5 - 1e-9) * 5;

/**
 * 직선거리 추정. 식은 2026-12-13(일) 오전 카카오 표본(대중교통 100·자동차 50구간)에 맞춘 값:
 * 조회 시간은 대중교통 20√km − 6.2, 자동차 8.2√km − 1.8 로 보고 교통수단별 배수를 곱함. 평균 오차 20% 안팎
 */
export function estimateLeg(a: Point, b: Point, mode: TravelMode, carFactor = CAR_FACTOR): Leg {
  const km = distanceKm(a, b);
  if (km < 0.8) return { km, walk: true, minutes: roundUp5(Math.max(3, ((km * 1.3) / 4) * 60)) };
  const root = Math.sqrt(km);
  const minutes = mode === "car" ? (8.2 * root - 1.8) * carFactor : (20 * root - 6.2) * TRANSIT_FACTOR;
  return { km, walk: false, minutes: roundUp5(minutes) };
}

/**
 * 하루 일정: start(그날 출발 숙소) → stops → end(그날 도착 숙소). 숙소 하나면 start = end.
 * 방문지가 없는 날은 출발·도착 숙소가 다를 때만 그 사이 이동(back)을 넣고, 식사 시간은 0
 */
export function buildDay(stops: Stop[], mode: TravelMode, start: Point | null, end: Point | null, meals: number, leg: LegFn = estimateLeg): DayPlan {
  const legs = stops.map((s, i) => {
    const from = i ? stops[i - 1] : start;
    return from ? leg(from, s, mode) : null;
  });
  const last = stops.length ? stops[stops.length - 1] : start;
  const back = end && last && !(stops.length === 0 && last.lat === end.lat && last.lng === end.lng) ? leg(last, end, mode) : null;
  return {
    stops,
    legs,
    back,
    stayMinutes: stops.reduce((n, s) => n + s.stay, 0),
    travelMinutes: legs.reduce((n, l) => n + (l?.minutes ?? 0), back?.minutes ?? 0),
    mealMinutes: stops.length ? meals : 0, // 방문지 없는 날(편집 중 빈 날)은 식사도 안 잡음
  };
}

/**
 * 하루 안 순서: S → … → E (S = E 면 숙소 왕복 고리). 양 끝은 고정. 가까운 곳 잇기 → 2-opt·or-opt(1~3곳 묶음 옮기기, 뒤집어 넣기 포함).
 * 이동 시간표는 방향과 관계없게 만들어(costTable) 바뀌는 구간만 계산함
 */
/** 이동 시간표: 두 방향이 같은 값(앞 순번 → 뒤 순번). 숙소 없는 칸(null)은 거리 0 */
function costTable(pts: (Point | null)[], mode: TravelMode, leg: LegFn) {
  const c = pts.map(() => new Array<number>(pts.length).fill(0));
  pts.forEach((a, i) => {
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (!a || !b) continue;
      // 5분 단위라 같은 값이 많음 → 아주 작은 거리 값으로 가까운 쪽을 고름 (하루 합쳐도 1분 미만)
      const { minutes, km } = leg(a, b, mode);
      c[i][j] = c[j][i] = minutes + km * 0.001;
    }
  });
  return c;
}

function routeIndices(ids: number[], c: number[][], S: number, E: number) {
  const rest = [...ids];
  const p = [S];
  while (rest.length) {
    const last = p[p.length - 1];
    let k = 0;
    for (let i = 1; i < rest.length; i++) if (c[last][rest[i]] < c[last][rest[k]]) k = i;
    p.push(...rest.splice(k, 1));
  }
  p.push(E);
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 1; i < p.length - 2; i++) {
      for (let j = i + 1; j < p.length - 1; j++) {
        const d = c[p[i - 1]][p[j]] + c[p[i]][p[j + 1]] - c[p[i - 1]][p[i]] - c[p[j]][p[j + 1]];
        if (d < -1e-6) {
          for (let x = i, y = j; x < y; x++, y--) [p[x], p[y]] = [p[y], p[x]];
          changed = true;
        }
      }
    }
    for (let seg = 1; seg <= 3; seg++) {
      for (let i = 1; i + seg < p.length; i++) {
        const first = p[i];
        const last = p[i + seg - 1];
        const gain = c[p[i - 1]][first] + c[last][p[i + seg]] - c[p[i - 1]][p[i + seg]];
        const rest = [...p.slice(0, i), ...p.slice(i + seg)];
        let best = { d: -1e-6, k: -1, rev: false };
        for (let k = 1; k < rest.length; k++) {
          if (k === i) continue;
          const [a, b] = [rest[k - 1], rest[k]];
          const fwd = c[a][first] + c[last][b] - c[a][b] - gain;
          const rev = c[a][last] + c[first][b] - c[a][b] - gain;
          if (fwd < best.d) best = { d: fwd, k, rev: false };
          if (rev < best.d) best = { d: rev, k, rev: true };
        }
        if (best.k >= 0) {
          const piece = p.slice(i, i + seg);
          if (best.rev) piece.reverse();
          p.splice(0, p.length, ...rest.slice(0, best.k), ...piece, ...rest.slice(best.k));
          changed = true;
        }
      }
    }
  }
  let len = 0;
  for (let k = 1; k < p.length; k++) len += c[p[k - 1]][p[k]];
  return { order: p.slice(1, -1), travel: len };
}

/**
 * 날짜 배정은 그대로 두고 하루 순서만 다시 짬: start → … → end, 양 끝 고정 (자세히 편집하기에서 숙소를 바꿀 때).
 * 숙소가 없는 끝은 모든 곳과 거리 0 인 가상 점으로 둬서 그쪽 끝은 자유롭게 정해짐
 */
export function routeDay(stops: Stop[], mode: TravelMode, start: Point | null, end: Point | null, leg: LegFn = estimateLeg): Stop[] {
  if (stops.length < 2) return stops;
  const sorted = [...stops].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); // 넣은 순서와 관계없이 같은 결과
  const pts: (Point | null)[] = [...sorted, start, end];
  const c = costTable(pts, mode, leg);
  const n = sorted.length;
  return routeIndices(sorted.map((_, i) => i), c, n, n + 1).order.map((i) => sorted[i]);
}

/* ───────────── 예전 방식 (한 줄로 잇고 순서대로 자르기): 비교 기준·시작안·안전망 ───────────── */

/** 가까운 곳 잇기 → 2-opt 로 꼬인 구간 풀기. 시작점을 바꿔 가며 가장 짧은 순서를 고름 */
function orderStops(stops: Stop[], mode: TravelMode, origin: Point | null, leg: LegFn): Stop[] {
  if (stops.length < 3 && !origin) return stops;
  const n = stops.length;
  // 이동 시간표 (마지막 줄·칸은 출발점)
  const pts: (Point | null)[] = [...stops, origin];
  const c = costTable(pts, mode, leg);
  const O = n;
  const edge = (a: number | undefined, b: number | undefined) => (a === undefined || b === undefined ? 0 : c[a][b]);
  const head = origin ? O : undefined;

  let best: number[] = stops.map((_, i) => i);
  let bestLength = Infinity;
  for (let first = 0; first < n; first++) {
    const rest = stops.map((_, i) => i).filter((i) => i !== first);
    const path = [first];
    while (rest.length) {
      const last = path[path.length - 1];
      let k = 0;
      for (let i = 1; i < rest.length; i++) if (c[last][rest[i]] < c[last][rest[k]]) k = i;
      path.push(...rest.splice(k, 1));
    }
    let current = edge(head, path[0]);
    for (let i = 1; i < n; i++) current += c[path[i - 1]][path[i]];
    // 2-opt: i..j 구간 뒤집기. 바뀌는 건 양 끝 연결 두 개뿐
    for (let improved = true; improved; ) {
      improved = false;
      for (let i = 0; i < n - 1; i++) {
        for (let j = i + 1; j < n; j++) {
          const before = i ? path[i - 1] : head;
          const after = j + 1 < n ? path[j + 1] : undefined;
          const d = edge(before, path[j]) + edge(path[i], after) - edge(before, path[i]) - edge(path[j], after);
          if (d < -0.5) {
            for (let x = i, y = j; x < y; x++, y--) [path[x], path[y]] = [path[y], path[x]];
            current += d;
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
  return best.map((i) => stops[i]);
}

/** 예전 방식: 한 줄 경로를 순서대로 잘라 날 수가 가장 적게. 식사 시간은 새 방식과 같이 한도에서 뺌 */
export function legacyPlanTrip(stops: Stop[], intensity: Intensity, mode: TravelMode, origin: Point | null, leg: LegFn = estimateLeg): DayPlan[] {
  if (!stops.length) return [];
  const path = orderStops(stops, mode, origin, leg);
  const limit = DAY_LIMIT[intensity];
  const cap = limit.minutes - limit.meals;
  const best: { score: number; from: number }[] = [{ score: 0, from: 0 }];
  for (let end = 1; end <= path.length; end++) {
    best[end] = { score: Infinity, from: end - 1 };
    for (let from = end - 1; from >= 0 && end - from <= limit.maxStops; from--) {
      const day = buildDay(path.slice(from, end), mode, origin, origin, limit.meals, leg);
      const total = day.stayMinutes + day.travelMinutes;
      // 한 곳만으로 하루를 넘는 곳(테마파크 등)은 그날 하나만 배정
      if (total > cap && end - from > 1) continue;
      const idle = Math.max(0, cap - total);
      const score = best[from].score + 1_000_000 + day.travelMinutes * 10 + (idle * idle) / 1000;
      if (score < best[end].score) best[end] = { score, from };
    }
  }
  const days: DayPlan[] = [];
  for (let end = path.length; end > 0; end = best[end].from) days.unshift(buildDay(path.slice(best[end].from, end), mode, origin, origin, limit.meals, leg));
  return days;
}

/* ───────────── 새 방식: 동네로 묶고, 날마다 숙소 왕복, 날짜 사이 옮기기·바꾸기 ───────────── */

type DayEval = { order: number[]; travel: number; stay: number; legPenalty: number; zones: number };

/**
 * 여행 일정: 날 수는 예전 방식보다 늘지 않게, 그 안에서 날마다 고르게·동네 적게·이동 짧게.
 * 같은 방문지면 담은 순서와 관계없이 같은 결과 (id 로 정렬, 난수 안 씀).
 */
export function planTrip(input: Stop[], intensity: Intensity, mode: TravelMode, origin: Point | null, leg: LegFn = estimateLeg): DayPlan[] {
  if (!input.length) return [];
  const stops = [...input].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const legacy = legacyPlanTrip(stops, intensity, mode, origin, leg);
  if (stops.length === 1) return legacy;

  const limit = DAY_LIMIT[intensity];
  const w = WEIGHTS[intensity];
  const cap = limit.minutes - limit.meals;
  const n = stops.length;
  // 출발점 자리: 숙소, 숙소가 없으면 모든 곳과 거리 0 인 가상 출발점 (한 줄 경로를 고리처럼 다루려고)
  const O = n;
  const pts: (Point | null)[] = [...stops, origin];
  const cost = costTable(pts, mode, leg);
  const zoneOf = (i: number) => stops[i].zone ?? stops[i].id;

  const route = (ids: number[]) => routeIndices(ids, cost, O, O);
  const cache = new Map<number, DayEval>();
  function evalDay(ids: number[]): DayEval {
    let key = 0;
    for (const i of ids) key += 2 ** i; // 방문지 최대 30곳이라 숫자 하나로 충분
    const hit = cache.get(key);
    if (hit) return hit;
    const { order, travel } = route(ids);
    const full = origin ? [O, ...order, O] : order; // 가상 출발점 구간은 이동이 아님
    let legPenalty = 0;
    for (let k = 1; k < full.length; k++) legPenalty += Math.max(0, cost[full[k - 1]][full[k]] - w.longLegMin) * w.longLeg;
    const ev: DayEval = {
      order,
      travel,
      stay: ids.reduce((s, i) => s + stops[i].stay, 0),
      legPenalty,
      zones: new Set(ids.map(zoneOf)).size,
    };
    cache.set(key, ev);
    return ev;
  }
  const feasible = (ids: number[]) => {
    if (!ids.length || ids.length > limit.maxStops) return false;
    if (ids.length === 1) return true;
    const e = evalDay(ids);
    return Math.floor(e.stay + e.travel) <= cap;
  };
  function score(evs: DayEval[], days: number) {
    const need = evs.reduce((s, e) => s + e.stay + e.travel, 0);
    const target = Math.min(1, need / (days * cap));
    let total = 0;
    for (const e of evs) {
      const fill = Math.min(1, (e.stay + e.travel) / cap);
      total += e.travel + w.balance * ((fill - target) * 10) ** 2;
      if (fill < w.minFill && target >= w.minFill) total += (w.minFill - fill) * 100 * w.under;
      total += (e.zones - 1) * w.zone + e.legPenalty;
    }
    return total;
  }

  /** 날짜 사이 다듬기: 옮기기·바꾸기를 점수가 좋아지는 동안 반복 */
  function localSearch(start: number[][]) {
    const days = start.map((d) => [...d]);
    const evs = days.map(evalDay);
    let best = score(evs, days.length);
    /** a·b 날을 na·nb 로 바꿨을 때 점수 (나머지 날은 그대로) */
    const trial = (a: number, b: number, na: number[], nb: number[]) => {
      if (!feasible(na) || !feasible(nb)) return Infinity;
      const [ea, eb] = [evs[a], evs[b]];
      [evs[a], evs[b]] = [evalDay(na), evalDay(nb)];
      const s = score(evs, days.length);
      [evs[a], evs[b]] = [ea, eb];
      return s;
    };
    const accept = (a: number, b: number, na: number[], nb: number[], s: number) => {
      [days[a], days[b], evs[a], evs[b], best] = [na, nb, evalDay(na), evalDay(nb), s];
    };
    for (let pass = 0; pass < 40; pass++) {
      let improved = false;
      for (let a = 0; a < days.length; a++) {
        for (let b = 0; b < days.length; b++) {
          if (a === b) continue;
          // 옮기기: a 의 한 곳을 b 로
          for (let i = 0; i < days[a].length && days[a].length > 1; i++) {
            const na = days[a].filter((_, k) => k !== i);
            const nb = [...days[b], days[a][i]];
            const s = trial(a, b, na, nb);
            if (s < best - 0.01) [improved] = [true, accept(a, b, na, nb, s)];
          }
          // 바꾸기: a 의 한 곳과 b 의 한 곳 (a < b 일 때만)
          if (a > b) continue;
          for (let i = 0; i < days[a].length; i++) {
            for (let j = 0; j < days[b].length; j++) {
              const na = days[a].map((x, k) => (k === i ? days[b][j] : x));
              const nb = days[b].map((x, k) => (k === j ? days[a][i] : x));
              const s = trial(a, b, na, nb);
              if (s < best - 0.01) [improved] = [true, accept(a, b, na, nb, s)];
            }
          }
        }
      }
      if (!improved) break;
    }
    return { days, score: best };
  }

  /** 한 줄 순서를 D 개 날로 고르게 자르기 (필요 시간이 목표에 가깝게) */
  function splitEven(seq: number[], D: number): number[][] | null {
    const need = (from: number, to: number) => {
      const e = evalDay(seq.slice(from, to));
      return e.stay + e.travel;
    };
    const ok = (from: number, to: number) => feasible(seq.slice(from, to));
    let totalNeed = 0;
    for (const i of seq) totalNeed += stops[i].stay;
    const target = Math.min(cap, totalNeed / D + 60);
    // dp[d][end]: 앞 end 곳을 d 일로 나눴을 때 최소 비용
    const dp = Array.from({ length: D + 1 }, () => new Array<number>(seq.length + 1).fill(Infinity));
    const from = Array.from({ length: D + 1 }, () => new Array<number>(seq.length + 1).fill(-1));
    dp[0][0] = 0;
    for (let d = 1; d <= D; d++) {
      for (let end = d; end <= seq.length; end++) {
        for (let start = Math.max(d - 1, end - limit.maxStops); start < end; start++) {
          if (dp[d - 1][start] === Infinity || !ok(start, end)) continue;
          const c = dp[d - 1][start] + (need(start, end) - target) ** 2;
          if (c < dp[d][end]) [dp[d][end], from[d][end]] = [c, start];
        }
      }
    }
    if (dp[D][seq.length] === Infinity) return null;
    const out: number[][] = [];
    for (let d = D, end = seq.length; d > 0; d--) {
      const s = from[d][end];
      out.unshift(seq.slice(s, end));
      end = s;
    }
    return out;
  }

  // 시작안에 쓸 한 줄 순서들
  const idx = new Map(stops.map((s, i) => [s, i]));
  const legacyDays = legacy.map((d) => d.stops.map((s) => idx.get(s)!));
  const globalSeq = legacyDays.flat();
  const zoneSeqs = (() => {
    // 동네별로 모으고, 동네 순서는 가까운 동네 잇기. 시작 동네를 몇 가지로 바꿔 봄
    const groups = new Map<string, number[]>();
    for (const i of globalSeq) groups.set(zoneOf(i), [...(groups.get(zoneOf(i)) ?? []), i]);
    const names = [...groups.keys()].sort();
    const center = (z: string) => {
      const g = groups.get(z)!;
      return { lat: g.reduce((s, i) => s + stops[i].lat, 0) / g.length, lng: g.reduce((s, i) => s + stops[i].lng, 0) / g.length };
    };
    const cs = new Map(names.map((z) => [z, center(z)]));
    const ref = origin ?? cs.get(names[0])!;
    const starts = [...names].sort((a, b) => distanceKm(cs.get(b)!, ref) - distanceKm(cs.get(a)!, ref)).slice(0, 3);
    return starts.map((first) => {
      const rest = names.filter((z) => z !== first);
      const order = [first];
      while (rest.length) {
        const last = cs.get(order[order.length - 1])!;
        rest.sort((a, b) => distanceKm(cs.get(a)!, last) - distanceKm(cs.get(b)!, last));
        order.push(rest.shift()!);
      }
      return order.flatMap((z) => groups.get(z)!);
    });
  })();

  const lowerBound = Math.max(
    1,
    Math.ceil(stops.reduce((s, x) => s + x.stay, 0) / cap),
    Math.ceil(n / limit.maxStops),
  );
  for (let D = Math.min(lowerBound, legacy.length); D <= legacy.length; D++) {
    const seeds: number[][][] = [];
    // 예전 결과는 하루 순서를 다시 정하면 이동이 조금 달라질 수 있어 한도를 다시 확인 (안 맞으면 아래에서 예전 결과 그대로)
    if (D === legacy.length && legacyDays.every(feasible)) seeds.push(legacyDays);
    for (const seq of [globalSeq, ...zoneSeqs]) {
      const s = splitEven(seq, D);
      if (s) seeds.push(s);
    }
    let best: { days: number[][]; score: number } | null = null;
    for (const seed of seeds) {
      const r = localSearch(seed);
      if (!best || r.score < best.score) best = r;
    }
    if (best) {
      // 예전 결과도 시작안이라 같은 날 수에서는 예전보다 나빠지지 않음
      return best.days.map((ids) => buildDay(evalDay(ids).order.map((i) => stops[i]), mode, origin, origin, limit.meals, leg));
    }
  }
  return legacy;
}
