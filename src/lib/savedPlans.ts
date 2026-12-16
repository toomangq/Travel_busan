/**
 * '내 일정': 다 짠 일정을 이름 붙여 저장 (브라우저 localStorage, 최대 SAVED_MAX 개).
 * 일정 화면은 버킷에 있는 곳만 보여 주므로, 다시 수정할 수 있게 저장 당시 버킷과 루트 체크도 함께 저장함.
 * 방문지 id·구·군 id·버킷 항목만 저장 (숙소 이름·좌표, 카카오 이동시간은 저장하지 않음).
 * 로그인을 붙이면 load/write 만 서버 호출로 바꾸면 됨. 확인: npm run check:saved-plans
 */
import { parseItems, type BucketItem } from "./bucketStorage.ts";
import { parsePlan, type EditedPlan } from "./planEdit.ts";
import { parseSelection, type RouteSelection } from "./routeStorage.ts";

export const SAVED_KEY = "travel-busan:saved-plans";
export const SAVED_MAX = 5;
export const NAME_MAX = 30;

/** 저장할 내용: 일정 + 저장 당시 버킷·루트 체크 */
export type PlanSnapshot = { plan: EditedPlan; items: BucketItem[]; routes: RouteSelection };
export type SavedPlan = PlanSnapshot & { id: string; name: string; savedAt: number };

/** 같은 이름이 있으면 " (2)" 를 붙임 (NAME_MAX 안에서) */
function uniqueName(base: string, taken: readonly string[]): string {
  const root = base.replace(/ \(\d+\)$/, ""); // "여행 (2)" 다음은 "여행 (3)"
  let name = base;
  for (let i = 2; taken.includes(name); i++) {
    const tail = ` (${i})`;
    name = root.slice(0, NAME_MAX - tail.length) + tail;
  }
  return name;
}

/** "부산 2박 3일". base: 다른 언어 화면에서 쓸 이름 */
export const defaultName = (dayCount: number, taken: readonly string[], base?: string): string =>
  uniqueName(base ? base.slice(0, NAME_MAX) : dayCount > 1 ? `부산 ${dayCount - 1}박 ${dayCount}일` : "부산 당일 여행", taken);

const cleanName = (name: string, fallback: string) => name.trim().slice(0, NAME_MAX) || fallback;

/** 저장본 안의 plan 에는 savedId 를 넣지 않음 (다시 수정할 때 붙임) */
function snapshotOf({ plan, items, routes }: PlanSnapshot): PlanSnapshot {
  const rest = { ...plan };
  delete rest.savedId;
  return { plan: rest, items, routes };
}

/** 새로 저장. 가득 찼으면 null (자동으로 지우지 않음) */
export function addSaved(list: SavedPlan[], id: string, name: string, snap: PlanSnapshot, now = Date.now()): SavedPlan[] | null {
  if (list.length >= SAVED_MAX) return null;
  const taken = list.map((s) => s.name);
  const unique = uniqueName(cleanName(name, defaultName(snap.plan.days.length, taken)), taken);
  return [...list, { ...snapshotOf(snap), id, name: unique, savedAt: now }];
}

/** 저장한 일정에 덮어쓰기. 없어진 일정이면 null */
export function overwriteSaved(list: SavedPlan[], id: string, name: string, snap: PlanSnapshot, now = Date.now()): SavedPlan[] | null {
  if (!list.some((s) => s.id === id)) return null;
  return list.map((s) => (s.id === id ? { ...snapshotOf(snap), id, name: cleanName(name, s.name), savedAt: now } : s));
}

export const renameSaved = (list: SavedPlan[], id: string, name: string): SavedPlan[] =>
  list.map((s) => (s.id === id ? { ...s, name: cleanName(name, s.name) } : s));

export const removeSaved = (list: SavedPlan[], id: string): SavedPlan[] => list.filter((s) => s.id !== id);

/** 깨진 항목은 버리고 나머지는 살림 */
export function parseSaved(raw: string | null, knownRoutes: ReadonlySet<string>, isAnchor?: (id: string) => boolean): SavedPlan[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { v?: unknown; plans?: unknown };
    if (data?.v !== 1 || !Array.isArray(data.plans)) return [];
    const seen = new Set<string>();
    return (data.plans as Partial<SavedPlan>[]).flatMap((s) => {
      const plan = parsePlan(s?.plan, isAnchor);
      if (!s || !plan || typeof s.id !== "string" || typeof s.name !== "string" || seen.has(s.id)) return [];
      seen.add(s.id);
      return [
        {
          id: s.id,
          name: s.name,
          savedAt: typeof s.savedAt === "number" ? s.savedAt : 0,
          plan,
          items: parseItems(s.items),
          routes: parseSelection(JSON.stringify(s.routes ?? null), knownRoutes),
        },
      ];
    });
  } catch {
    return [];
  }
}

export function loadSavedRaw(): string | null {
  try {
    return localStorage.getItem(SAVED_KEY);
  } catch {
    return null;
  }
}

/** 저장이 막혔거나 용량을 넘으면 false (화면에서 실패를 알림) */
export function writeSaved(list: SavedPlan[]): boolean {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ v: 1, plans: list }));
    return true;
  } catch {
    return false;
  }
}
