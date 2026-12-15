"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { BUCKET_KEY, BUCKET_MAX, loadBucket, saveBucket, type BucketItem } from "@/lib/bucketStorage";
import type { Place } from "@/types/place";

type AddResult = "added" | "exists" | "full";

type BucketValue = {
  items: BucketItem[];
  ids: Set<string>;
  /** localStorage에서 읽기 전에는 false (깜빡임·저장 덮어쓰기 방지) */
  ready: boolean;
  has: (id: string) => boolean;
  add: (id: string, place?: Place) => AddResult;
  remove: (id: string) => void;
  toggle: (id: string, place?: Place) => AddResult | "removed";
  /** 앱 명소 여러 곳을 한 번에 담기 (상한까지, 이미 있는 곳은 건너뜀). 담은 항목(id·addedAt)을 돌려줌 */
  addMany: (ids: string[]) => { id: string; addedAt: number }[];
  /** 여러 곳을 한 번에 빼기 */
  removeMany: (ids: string[]) => void;
  clear: () => void;
  /** 통째로 바꾸기 (저장한 일정을 다시 수정할 때 저장 당시 버킷으로) */
  replace: (items: BucketItem[]) => void;
};

const Ctx = createContext<BucketValue | null>(null);

const EMPTY: BucketItem[] = [];
const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheItems: BucketItem[] = EMPTY;

/** localStorage 값이 바뀐 경우에만 새 배열을 돌려줘 불필요한 렌더를 막는다 */
function getSnapshot(): BucketItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BUCKET_KEY);
  } catch {}
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheItems = loadBucket();
  }
  return cacheItems;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === BUCKET_KEY && cb(); // 다른 탭의 변경
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const noopSubscribe = () => () => {};

export function BucketProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  // 서버·첫 하이드레이션에서는 false, 이후 true (저장 전 깜빡임 방지)
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const commit = useCallback((next: BucketItem[]) => {
    saveBucket(next);
    // 저장이 막힌 환경에서도 이번 방문 동안은 동작하도록 캐시를 직접 갱신
    cacheItems = next;
    try {
      cacheRaw = localStorage.getItem(BUCKET_KEY);
    } catch {
      cacheRaw = null;
    }
    listeners.forEach((l) => l());
  }, []);

  const ids = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  const value = useMemo<BucketValue>(() => {
    const add = (id: string, place?: Place): AddResult => {
      if (ids.has(id)) return "exists";
      if (items.length >= BUCKET_MAX) return "full";
      commit([...items, { id, addedAt: Date.now(), place }]);
      return "added";
    };
    const remove = (id: string) => commit(items.filter((i) => i.id !== id));
    return {
      items,
      ids,
      ready,
      has: (id) => ids.has(id),
      add,
      remove,
      toggle: (id, place) => (ids.has(id) ? (remove(id), "removed") : add(id, place)),
      clear: () => commit([]),
      replace: commit,
      // add·remove 를 여러 번 부르면 같은 items 를 기준으로 저장해 마지막 것만 남으므로 한 번에 처리
      addMany: (list) => {
        const room = Math.max(0, BUCKET_MAX - items.length);
        const now = Date.now();
        const fresh = [...new Set(list)]
          .filter((id) => !ids.has(id))
          .slice(0, room)
          .map((id, i) => ({ id, addedAt: now + i }));
        if (fresh.length) commit([...items, ...fresh]);
        return fresh;
      },
      removeMany: (list) => {
        const drop = new Set(list);
        if (items.some((i) => drop.has(i.id))) commit(items.filter((i) => !drop.has(i.id)));
      },
    };
  }, [items, ids, ready, commit]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBucket() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBucket은 BucketProvider 안에서만 쓸 수 있어요");
  return v;
}
