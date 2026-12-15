"use client";

import { useSyncExternalStore } from "react";
import { ROUTE_BY_ID } from "@/data/routes";
import { ORIGINS } from "@/lib/planData";
import {
  SAVED_KEY, addSaved, loadSavedRaw, overwriteSaved, parseSaved, removeSaved, renameSaved, writeSaved, type PlanSnapshot, type SavedPlan,
} from "@/lib/savedPlans";

const KNOWN_ROUTES = new Set(ROUTE_BY_ID.keys());
const isAnchor = (id: string) => ORIGINS.some((o) => o.id === id);
const EMPTY: SavedPlan[] = [];
const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cacheList: SavedPlan[] = EMPTY;

/** localStorage 값이 바뀐 경우에만 새 배열 */
function getSnapshot(): SavedPlan[] {
  const raw = loadSavedRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheList = raw ? parseSaved(raw, KNOWN_ROUTES, isAnchor) : EMPTY;
  }
  return cacheList;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => (e.key === SAVED_KEY || e.key === null) && cb(); // 다른 탭의 변경
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(next: SavedPlan[]): boolean {
  const ok = writeSaved(next);
  if (ok) listeners.forEach((l) => l());
  return ok;
}

export type SaveResult = { ok: true; id: string } | { ok: false; reason: "full" | "missing" | "blocked" };

/** 새로 저장(overwriteId 없음) 또는 덮어쓰기. 다른 탭에서 바뀌었을 수 있어 항상 지금 저장값 기준으로 */
function save(name: string, snap: PlanSnapshot, overwriteId?: string): SaveResult {
  const id = overwriteId ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const next = overwriteId ? overwriteSaved(getSnapshot(), id, name, snap) : addSaved(getSnapshot(), id, name, snap);
  if (!next) return { ok: false, reason: overwriteId ? "missing" : "full" };
  return commit(next) ? { ok: true, id } : { ok: false, reason: "blocked" };
}
const rename = (id: string, name: string) => commit(renameSaved(getSnapshot(), id, name));
const remove = (id: string) => commit(removeSaved(getSnapshot(), id));

/** 저장한 일정 목록 (저장한 순서) */
export function useSavedPlans() {
  const list = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  return { list, save, rename, remove };
}
