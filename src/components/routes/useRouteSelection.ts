"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { ROUTE_BY_ID } from "@/data/routes";
import { BUCKET_MAX } from "@/lib/bucketStorage";
import {
  EMPTY_SELECTION,
  ROUTES_KEY,
  checkRoute,
  loadSelectionRaw,
  parseSelection,
  recordAdded,
  routeOwnedItems,
  saveSelection,
  uncheckRoute,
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

  return { checked, owned, toggle };
}
