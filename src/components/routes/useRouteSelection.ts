"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { ROUTE_BY_ID } from "@/data/routes";
import { useI18n } from "@/i18n/I18nProvider";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import {
  EMPTY_SELECTION,
  ROUTES_KEY,
  checkRoute,
  loadSelectionRaw,
  lockingRoutes,
  parseSelection,
  recordAdded,
  routeOwnedItems,
  saveSelection,
  uncheckRoute,
  uncheckRoutes,
  type RouteSelection,
} from "@/lib/routeStorage";
import { useBucket } from "../bucket/BucketContext";

const KNOWN = new Set(ROUTE_BY_ID.keys());
const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheSel: RouteSelection = EMPTY_SELECTION;

/** localStorage 값이 바뀐 경우에만 새 객체 (불필요한 렌더 방지) */
function getSnapshot(): RouteSelection {
  const raw = loadSelectionRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheSel = parseSelection(raw, KNOWN);
  }
  return cacheSel;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === ROUTES_KEY && cb(); // 다른 탭의 변경
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(next: RouteSelection) {
  saveSelection(next);
  cacheSel = next;
  cacheRaw = loadSelectionRaw();
  listeners.forEach((l) => l());
}

export type RouteToggleResult = { added: string[]; removed: string[]; skipped: string[] };

/** 추천 루트 체크 상태 (새로고침해도 유지) + 체크·해제 때 경유 명소를 버킷리스트에 자동으로 담기·빼기 */
export function useRouteSelection() {
  const { t, lang, routeById } = useI18n();
  const sel = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SELECTION);
  const { ids, items, ready, addMany, removeMany } = useBucket();
  const checked = useMemo(() => new Set(sel.checked), [sel.checked]);
  /** 버킷리스트에서 루트별로 묶을 명소: 루트 id → 명소 id */
  const owned = useMemo(() => routeOwnedItems(sel, new Map(items.map((i) => [i.id, i.addedAt]))), [sel, items]);

  const toggle = useCallback(
    (id: string, on: boolean): RouteToggleResult => {
      const none: RouteToggleResult = { added: [], removed: [], skipped: [] };
      const cur = getSnapshot();
      // 버킷을 읽기 전이거나, 체크 상태가 이미 원하는 대로면(다른 탭·두 번 호출) 아무것도 안 함
      if (!ready || cur.checked.includes(id) === on) return none;
      if (on) {
        const route = ROUTE_BY_ID.get(id);
        if (!route) return none;
        const r = checkRoute(cur, route, ids, BUCKET_MAX - items.length);
        const added = addMany(r.add);
        commit(recordAdded(r.next, id, added.map((a) => ({ id: a.id, at: a.addedAt }))));
        return { added: added.map((a) => a.id), removed: [], skipped: r.skipped };
      }
      const r = uncheckRoute(cur, id, ROUTE_BY_ID, new Map(items.map((i) => [i.id, i.addedAt])));
      commit(r.next);
      removeMany(r.remove);
      return { added: [], removed: r.remove, skipped: [] };
    },
    [ready, ids, items, addMany, removeMany],
  );

  /** 모든 루트 체크와 "루트가 담은 곳" 기록을 지움 (버킷리스트 전체 비우기와 함께) */
  const reset = useCallback(() => commit(EMPTY_SELECTION), []);

  /** 체크와 "루트가 담은 곳" 기록을 통째로 바꿈 (저장한 일정을 다시 수정할 때, 버킷 replace 와 함께) */
  const restore = useCallback((next: RouteSelection) => commit(next), []);

  /** 이 명소를 개별로 뺄 수 없게 묶고 있는 루트 id */
  const locking = useCallback(
    (itemId: string) => lockingRoutes(getSnapshot(), new Map(items.map((i) => [i.id, i.addedAt])), itemId, ROUTE_BY_ID),
    [items],
  );

  /** 여러 루트를 한 번에 해제하고 루트가 담은 곳을 함께 빼기 */
  const removeRoutes = useCallback(
    (routeIds: string[]) => {
      const r = uncheckRoutes(getSnapshot(), routeIds, ROUTE_BY_ID, new Map(items.map((i) => [i.id, i.addedAt])));
      commit(r.next);
      removeMany(r.remove);
    },
    [items, removeMany],
  );

  /**
   * 버킷에서 하나를 빼기 전에 부름 (명소 카드·검색 결과 공통). 루트가 담은 곳은 하나만 뺄 수 없어 확인을 받고 루트째 뺌.
   * free: 묶여 있지 않으니 부른 쪽에서 빼면 됨 / removed: 루트째 뺐음 / kept: 취소
   */
  const confirmUnlock = useCallback(
    (itemId: string, name: string): "free" | "removed" | "kept" => {
      const routeIds = locking(itemId);
      if (!routeIds.length) return "free";
      const routes = routeIds.map((id) => (lang === "en" || lang === "zh-CN" ? `“${routeById.get(id)?.title}”` : `「${routeById.get(id)?.title}」`)).join(", ");
      const walking = routeIds.every((id) => ROUTE_BY_ID.get(id)?.group === "walking");
      const ok = window.confirm(t(walking ? "route.unlockWalking" : "route.unlockSuggested", { name, routes }));
      if (!ok) return "kept";
      removeRoutes(routeIds);
      return "removed";
    },
    [locking, removeRoutes, routeById, t, lang],
  );

  return { selection: sel, checked, owned, toggle, reset, restore, confirmUnlock };
}
