/**
 * 추천 루트 체크 상태 + "루트가 버킷리스트에 담은 명소" 기록 (localStorage)
 *
 * 규칙
 * - 체크: 경유 명소(stops) 중 버킷에 없는 곳만 담고, 그 id 를 added[루트]에 기록. 버킷이 가득 차면 남은 곳은 못 담음(skipped)
 * - 해제: added[루트]에 기록된 곳만 뺌 → 체크 전부터 직접 담아 둔 곳은 그대로 둠
 *   기록은 id + 담은 시각(addedAt). 버킷에 같은 시각으로 남아 있을 때만 뺌 → 체크한 뒤 사용자가 뺐다가 다시 담았거나,
 *   비우고 직접 담은 곳은 사용자 것으로 보고 남김
 *   단, 아직 체크된 다른 루트도 지나는 곳이면 빼지 않고 그 루트의 기록으로 넘김
 * - 계산은 순수 함수(checkRoute·uncheckRoute), 저장은 load/save. 화면 쪽은 components/routes/useRouteSelection.ts
 */

export const ROUTES_KEY = "travel-busan:routes";

export type RouteSelection = {
  v: 1;
  /** 체크한 루트 id (체크한 순서) */
  checked: string[];
  /** 루트 id → 그 루트를 체크하면서 버킷에 새로 담은 명소 (id, 담은 시각 = 버킷 항목의 addedAt) */
  added: Record<string, RouteAdded[]>;
};

export type RouteAdded = { id: string; at: number };

export const EMPTY_SELECTION: RouteSelection = { v: 1, checked: [], added: {} };

type RouteLike = { id: string; stops: string[] };

export function checkRoute(
  sel: RouteSelection,
  route: RouteLike,
  bucketIds: ReadonlySet<string>,
  /** 버킷에 더 담을 수 있는 자리 수 */
  room: number,
): { next: RouteSelection; add: string[]; skipped: string[] } {
  if (sel.checked.includes(route.id)) return { next: sel, add: [], skipped: [] };
  const missing = [...new Set(route.stops)].filter((id) => !bucketIds.has(id));
  const add = missing.slice(0, Math.max(0, room));
  const skipped = missing.slice(add.length);
  return {
    // 담은 시각은 버킷에 실제로 담은 뒤 recordAdded 로 채움 (버킷 항목의 addedAt)
    next: { v: 1, checked: [...sel.checked, route.id], added: { ...sel.added, [route.id]: [] } },
    add,
    skipped,
  };
}

/**
 * 함께 담을 수 없는 조합이면 안내 문구, 담을 수 있으면 null (사용자 결정)
 * 명소 루트(must-see)는 단독으로만: 담겨 있으면 다른 루트를 모두 막고, 걷는 루트가 담겨 있으면 명소 루트를 막음. 걷는 루트끼리는 여럿 가능.
 * 이미 담은 루트는 언제든 뺄 수 있음. 막힌 이유는 화면 문구 키(src/i18n/messages)로 돌려줌
 */
export function blockedReason(checked: ReadonlySet<string>, routeId: string, routes: ReadonlyMap<string, { group: string }>): "route.blockedMustSee" | "route.blockedMixed" | null {
  if (checked.has(routeId)) return null;
  const groups = [...checked].map((id) => routes.get(id)?.group);
  if (groups.includes("must-see")) return "route.blockedMustSee";
  if (groups.length && routes.get(routeId)?.group === "must-see") return "route.blockedMixed";
  return null;
}

export function uncheckRoute(
  sel: RouteSelection,
  routeId: string,
  routes: ReadonlyMap<string, RouteLike>,
  /** 지금 버킷: 명소 id → addedAt */
  bucket: ReadonlyMap<string, number>,
): { next: RouteSelection; remove: string[] } {
  if (!sel.checked.includes(routeId)) return { next: sel, remove: [] };
  const checked = sel.checked.filter((id) => id !== routeId);
  const added: Record<string, RouteAdded[]> = {};
  for (const id of checked) added[id] = [...(sel.added[id] ?? [])];
  const remove: string[] = [];
  for (const item of sel.added[routeId] ?? []) {
    // 버킷에서 빠졌거나 다시 담겨 시각이 바뀐 곳은 이제 루트 것이 아님
    if (bucket.get(item.id) !== item.at) continue;
    // 아직 체크된 다른 루트도 지나는 곳이면 그 루트가 담은 것으로 넘김
    const heir = checked.find((id) => routes.get(id)?.stops.includes(item.id));
    if (heir) {
      if (!added[heir].some((x) => x.id === item.id)) added[heir].push(item);
    } else remove.push(item.id);
  }
  return { next: { v: 1, checked, added }, remove };
}

/**
 * 이 명소를 하나만 뺄 수 없게 묶고 있는 루트 id (비어 있으면 자유롭게 뺄 수 있음)
 * 루트가 담은 곳이면, 그 곳을 지나는 체크된 루트를 모두 돌려줌 (하나만 풀면 다른 루트가 이어받아 남기 때문)
 */
export function lockingRoutes(sel: RouteSelection, bucket: ReadonlyMap<string, number>, itemId: string, routes: ReadonlyMap<string, RouteLike>): string[] {
  if (![...routeOwnedItems(sel, bucket).values()].some((ids) => ids.includes(itemId))) return [];
  return sel.checked.filter((id) => routes.get(id)?.stops.includes(itemId));
}

/** 여러 루트를 한 번에 해제 (버킷에서 뺄 곳을 모아서 돌려줌) */
export function uncheckRoutes(
  sel: RouteSelection,
  routeIds: string[],
  routes: ReadonlyMap<string, RouteLike>,
  bucket: ReadonlyMap<string, number>,
): { next: RouteSelection; remove: string[] } {
  let next = sel;
  const remove: string[] = [];
  for (const id of routeIds) {
    const r = uncheckRoute(next, id, routes, bucket);
    next = r.next;
    remove.push(...r.remove);
  }
  return { next, remove };
}

/**
 * 버킷리스트에서 루트별로 묶어 보여 줄 명소: 체크된 루트가 담았고, 버킷에 같은 시각으로 아직 있는 곳 (체크한 순서대로)
 * 루트 id → 명소 id (그 루트의 기록 순서 = 담은 순서)
 */
export function routeOwnedItems(sel: RouteSelection, bucket: ReadonlyMap<string, number>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const routeId of sel.checked) {
    const ids = (sel.added[routeId] ?? []).filter((x) => bucket.get(x.id) === x.at).map((x) => x.id);
    if (ids.length) out.set(routeId, ids);
  }
  return out;
}

/** 체크 결과 + 실제로 버킷에 담긴 항목(addMany 결과)으로 기록 확정 */
export function recordAdded(next: RouteSelection, routeId: string, added: RouteAdded[]): RouteSelection {
  return { ...next, added: { ...next.added, [routeId]: added } };
}

/** 깨진 값·없어진 루트는 버림 */
export function parseSelection(raw: string | null, knownIds: ReadonlySet<string>): RouteSelection {
  if (!raw) return EMPTY_SELECTION;
  try {
    const data = JSON.parse(raw) as Partial<RouteSelection>;
    if (data.v !== 1 || !Array.isArray(data.checked)) return EMPTY_SELECTION;
    const checked = [...new Set(data.checked.filter((id): id is string => typeof id === "string" && knownIds.has(id)))];
    const added: Record<string, RouteAdded[]> = {};
    for (const id of checked) {
      const list: unknown = data.added?.[id];
      added[id] = Array.isArray(list)
        ? list.filter((x): x is RouteAdded => typeof x?.id === "string" && typeof x?.at === "number").map((x) => ({ id: x.id, at: x.at }))
        : [];
    }
    return { v: 1, checked, added };
  } catch {
    return EMPTY_SELECTION;
  }
}

export function loadSelectionRaw(): string | null {
  try {
    return localStorage.getItem(ROUTES_KEY);
  } catch {
    return null;
  }
}

export function saveSelection(sel: RouteSelection) {
  try {
    localStorage.setItem(ROUTES_KEY, JSON.stringify(sel));
  } catch {
    /* 저장이 막힌 환경: 이번 방문 동안만 메모리로 */
  }
}
