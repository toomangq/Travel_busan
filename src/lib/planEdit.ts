/**
 * 자세히 편집하기: 자동 일정을 복사해 사용자가 고치는 일정 (순수 함수 + localStorage 저장).
 * 숙소는 날 경계마다 하나(anchors, 길이 = 날 수 + 1): Day d 는 anchors[d] → anchors[d + 1].
 * 가운데 칸이 밤별 숙소, 맨 앞·맨 뒤는 첫날 출발·마지막 날 도착. 값은 구·군 id 또는 ""(지정 안 함).
 * 저장하는 건 방문지 id 와 구·군 id 뿐 (숙소 이름·주소·좌표, 카카오 경로 값은 저장하지 않음).
 * 계획: .omc/plans/itinerary-edit-lodging.md, 확인: npm run check:plan-edit
 */
import { buildDay, routeDay, type DayPlan, type Intensity, type LegFn, type Point, type Stop, type TravelMode } from "./itinerary.ts";

export type EditedPlan = {
  v: 1;
  intensity: Intensity;
  mode: TravelMode;
  /** 날마다 방문지 id 순서. 빈 날 허용 */
  days: string[][];
  /** 길이 days.length + 1 */
  anchors: string[];
  /** 여행 시작 날짜 "YYYY-MM-DD" (PDF 날짜·요일용, 선택) */
  startDate?: string;
  /** '내 일정'에 저장한 일정이면 그 id (다시 저장할 때 덮어쓰기용, savedPlans.ts) */
  savedId?: string;
  createdAt: number;
};

export type Anchor = Point & { name: string };
/** 구·군 id → 숙소 위치 (없거나 "" 면 null) */
export type AnchorOf = (id: string) => Anchor | null;

/** 편집 일정을 화면에 그릴 모양: 날마다 DayPlan + 그날 출발·도착 숙소 */
export type EditedDay = { day: DayPlan; start: Anchor | null; end: Anchor | null; startId: string; endId: string };

/** 자동 일정 → 편집 일정 (모든 밤 같은 숙소) */
export function fromAuto(days: DayPlan[], originId: string, intensity: Intensity, mode: TravelMode, now = Date.now()): EditedPlan {
  const ids = days.map((d) => d.stops.map((s) => s.id));
  if (!ids.length) ids.push([]);
  return { v: 1, intensity, mode, days: ids, anchors: Array(ids.length + 1).fill(originId), createdAt: now };
}

/**
 * 버킷과 맞추기: 버킷에서 빠진 곳은 날에서 지우고, 일정에 없는 곳은 unplaced 로 돌려줌.
 * stops 는 toStops 결과 (숙박·머무는 시간 데이터 없는 곳은 이미 빠져 있어 unplaced 에도 안 들어감).
 * 바뀐 게 없으면 같은 plan 객체를 돌려줌 (저장을 줄이려고)
 */
export function syncWithBucket(plan: EditedPlan, stops: Stop[]): { plan: EditedPlan; unplaced: Stop[] } {
  const known = new Set(stops.map((s) => s.id));
  let changed = false;
  const days = plan.days.map((d) => {
    const kept = d.filter((id) => known.has(id));
    if (kept.length !== d.length) changed = true;
    return kept;
  });
  const placed = new Set(days.flat());
  return { plan: changed ? { ...plan, days } : plan, unplaced: stops.filter((s) => !placed.has(s.id)) };
}

/** 편집 일정 → 화면용 날짜별 일정. 머무는 시간·이동은 저장하지 않고 매번 계산 */
export function toEditedDays(plan: EditedPlan, stops: Stop[], anchorOf: AnchorOf, meals: number): EditedDay[] {
  const byId = new Map(stops.map((s) => [s.id, s]));
  return plan.days.map((ids, d) => {
    const [startId, endId] = [plan.anchors[d] ?? "", plan.anchors[d + 1] ?? ""];
    const [start, end] = [anchorOf(startId), anchorOf(endId)];
    const dayStops = ids.flatMap((id) => byId.get(id) ?? []);
    return { day: buildDay(dayStops, plan.mode, start, end, meals), start, end, startId, endId };
  });
}

type Ctx = { stops: Stop[]; anchorOf: AnchorOf; leg?: LegFn };

/** 고른 날들의 순서만 다시 짬 (그날 출발·도착 숙소 기준) */
function reorder(plan: EditedPlan, dayIdx: Iterable<number>, { stops, anchorOf, leg }: Ctx): EditedPlan {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const days = plan.days.map((d) => [...d]);
  for (const d of new Set(dayIdx)) {
    if (d < 0 || d >= days.length) continue;
    const dayStops = days[d].flatMap((id) => byId.get(id) ?? []);
    days[d] = routeDay(dayStops, plan.mode, anchorOf(plan.anchors[d]), anchorOf(plan.anchors[d + 1]), leg).map((s) => s.id);
  }
  return { ...plan, days };
}

/**
 * k 번째 경계의 숙소를 바꾸고, 그 경계에 닿는 앞뒤 두 날만 순서를 다시 짬.
 * 1박 숙소를 바꿀 때 첫날 출발이 1박과 같았으면 같이 바꿈 (마지막 밤·마지막 날 도착도 같음)
 */
export function setAnchor(plan: EditedPlan, k: number, id: string, ctx: Ctx): EditedPlan {
  const n = plan.days.length;
  if (k < 0 || k > n || plan.anchors[k] === id) return plan;
  const anchors = [...plan.anchors];
  const old = anchors[k];
  anchors[k] = id;
  // 첫날 출발·마지막 날 도착이 그 밤 숙소와 같았으면 따라감 (그 날은 이미 k-1·k 안에 들어 있음)
  if (n > 1 && k === 1 && anchors[0] === old) anchors[0] = id;
  if (n > 1 && k === n - 1 && anchors[n] === old) anchors[n] = id;
  return reorder({ ...plan, anchors }, [k - 1, k], ctx);
}

/** 방문지를 다른 날로 (일정에 없던 곳이면 넣기). 받는 날만 순서를 다시 짜고, 보낸 날은 그 곳만 빠짐 (▲▼로 정한 순서 유지) */
export function moveStop(plan: EditedPlan, stopId: string, toDay: number, ctx: Ctx): EditedPlan {
  if (toDay < 0 || toDay >= plan.days.length) return plan;
  const from = plan.days.findIndex((d) => d.includes(stopId));
  if (from === toDay) return plan;
  const days = plan.days.map((d, i) => (i === from ? d.filter((x) => x !== stopId) : i === toDay ? [...d, stopId] : d));
  return reorder({ ...plan, days }, [toDay], ctx);
}

/** 일정에서 빼기 (버킷에는 남아 '아직 안 넣은 곳'으로 감) */
export function removeStop(plan: EditedPlan, stopId: string): EditedPlan {
  return { ...plan, days: plan.days.map((d) => d.filter((x) => x !== stopId)) };
}

/** 같은 날 안에서 한 칸 위(-1)·아래(+1). 사용자가 정한 순서라 다시 짜지 않음 */
export function shiftStop(plan: EditedPlan, day: number, index: number, dir: -1 | 1): EditedPlan {
  const d = plan.days[day];
  const j = index + dir;
  if (!d || index < 0 || index >= d.length || j < 0 || j >= d.length) return plan;
  const next = [...d];
  [next[index], next[j]] = [next[j], next[index]];
  return { ...plan, days: plan.days.map((x, i) => (i === day ? next : x)) };
}

/** 맨 뒤에 빈 날 추가 (마지막 날 도착 숙소를 그대로 이어 씀) */
export function addDay(plan: EditedPlan): EditedPlan {
  const last = plan.anchors[plan.anchors.length - 1] ?? "";
  return { ...plan, days: [...plan.days, []], anchors: [...plan.anchors, last] };
}

/**
 * 빈 날만 지움 (하루짜리는 못 지움). 지운 날의 도착 경계를 없애 다음 날이 그 전 숙소에서 출발.
 * 마지막 날을 지우면 그날 출발 경계(마지막 밤)를 없애, 정해 둔 "마지막 날 도착"은 남김
 */
export function removeDay(plan: EditedPlan, d: number, ctx: Ctx): EditedPlan {
  const n = plan.days.length;
  if (n <= 1 || plan.days[d]?.length !== 0) return plan;
  const last = d === n - 1;
  const days = plan.days.filter((_, i) => i !== d);
  const anchors = plan.anchors.filter((_, i) => i !== (last ? d : d + 1));
  return reorder({ ...plan, days, anchors }, [last ? d - 1 : d], ctx);
}

/** 여행 Style·방법 바꾸기: 날짜 배정은 그대로, 모든 날 순서를 다시 짬. stops 는 새 Style 기준 toStops 결과 */
export function setStyle(plan: EditedPlan, change: { intensity?: Intensity; mode?: TravelMode }, ctx: Ctx): EditedPlan {
  const next = { ...plan, ...change };
  if (next.intensity === plan.intensity && next.mode === plan.mode) return plan; // 이미 고른 값: ▲▼로 정한 순서를 지킴
  return reorder(next, next.days.keys(), ctx);
}

/** 가장 많이 묵은 숙소의 구·군 id (없으면 ""). 첫날 출발·마지막 날 도착은 묵은 곳이 아니라서, 밤 숙소가 없을 때만 봄 */
export function mainAnchor(plan: EditedPlan): string {
  const nights = plan.anchors.slice(1, -1).filter(Boolean);
  const count = new Map<string, number>();
  (nights.length ? nights : plan.anchors).forEach((id) => id && count.set(id, (count.get(id) ?? 0) + 1));
  return [...count].sort((x, y) => y[1] - x[1])[0]?.[0] ?? "";
}

/* ───────────── 저장 (브라우저 localStorage) ───────────── */

export const PLAN_KEY = "travel-busan:plan";

const isIntensity = (x: unknown): x is Intensity => x === "relaxed" || x === "normal" || x === "packed";
const isStrings = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");

/**
 * 저장값 검사: 모양이 다르면(깨짐·옛 버전) null.
 * 같은 방문지가 두 번 있으면 처음 것만, 모르는 숙소 id(isAnchor 가 false)는 ""(지정 안 함)로
 */
export function parsePlan(raw: unknown, isAnchor: (id: string) => boolean = () => true): EditedPlan | null {
  const p = raw as Partial<EditedPlan> | null;
  if (!p || p.v !== 1 || !isIntensity(p.intensity) || (p.mode !== "transit" && p.mode !== "car")) return null;
  if (!Array.isArray(p.days) || !p.days.length || !p.days.every(isStrings)) return null;
  if (!isStrings(p.anchors) || p.anchors.length !== p.days.length + 1) return null;
  // 날짜만 이상하면 날짜만 버림 (일정까지 잃지 않게)
  const startDate = typeof p.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) ? p.startDate : undefined;
  const seen = new Set<string>();
  const days = p.days.map((d) => d.filter((id) => !seen.has(id) && !!seen.add(id)));
  return {
    v: 1,
    intensity: p.intensity,
    mode: p.mode,
    days,
    anchors: p.anchors.map((a) => (a && isAnchor(a) ? a : "")),
    ...(startDate ? { startDate } : {}),
    ...(typeof p.savedId === "string" && p.savedId ? { savedId: p.savedId } : {}),
    createdAt: typeof p.createdAt === "number" ? p.createdAt : 0,
  };
}

export function loadPlan(isAnchor?: (id: string) => boolean): EditedPlan | null {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    return raw ? parsePlan(JSON.parse(raw), isAnchor) : null;
  } catch {
    return null; // 저장소가 막혔거나 깨진 값
  }
}

export function loadPlanRaw(): string | null {
  try {
    return localStorage.getItem(PLAN_KEY);
  } catch {
    return null;
  }
}

export function savePlan(plan: EditedPlan | null) {
  try {
    if (plan) localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
    else localStorage.removeItem(PLAN_KEY);
  } catch {
    /* 저장 금지·용량 초과: 이번 방문 동안만 메모리로 */
  }
}
