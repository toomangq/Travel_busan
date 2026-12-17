"use client";

import { signIn, signOut } from "next-auth/react";
import { useSyncExternalStore } from "react";
import type { LoginProvider } from "@/auth";
import { ROUTE_BY_ID } from "@/data/routes";
import { ORIGINS } from "@/lib/planData";
import {
  SAVED_KEY, SAVED_MAX, addSaved, loadSavedRaw, overwriteSaved, parseSaved, removeSaved, renameSaved, writeSaved, type PlanSnapshot, type SavedPlan,
} from "@/lib/savedPlans";

const KNOWN_ROUTES = new Set(ROUTE_BY_ID.keys());
const isAnchor = (id: string) => ORIGINS.some((o) => o.id === id);
const EMPTY: SavedPlan[] = [];
const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cacheList: SavedPlan[] = EMPTY;

/** 이 브라우저에 저장한 일정. localStorage 값이 바뀐 경우에만 새 배열 */
function localPlans(): SavedPlan[] {
  const raw = loadSavedRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheList = raw ? parseSaved(raw, KNOWN_ROUTES, isAnchor) : EMPTY;
  }
  return cacheList;
}

/* ───────────── 계정 (로그인하면 서버에 저장) ───────────── */

/** out: 이 브라우저에 저장 / in: 계정에 저장 / loading: 불러오는 중 / error: 계정에 연결 못 함 → 이 브라우저에 저장해 두고 연결되면 옮김 */
export type AccountStatus = "out" | "loading" | "in" | "error";
type Account = { status: AccountStatus; plans: SavedPlan[]; /** 방금 계정으로 옮긴 수 */ moved: number };

/** 로그인한 적이 있는 브라우저에만 남기는 표시. 로그인 안 한 사람은 서버에 묻지 않음 */
const ACCOUNT_KEY = "travel-busan:account";
const OUT: Account = { status: "out", plans: EMPTY, moved: 0 };
const STALE = 30_000;
let account = OUT;
let started = false;
let loadedAt = 0;
let loading: Promise<void> | null = null;
/** 로그아웃할 때마다 올림. 그 전에 보낸 요청의 늦은 답이 일정을 되살리지 않게 */
let era = 0;

const onAccount = () => account.status === "in" || account.status === "loading";
const notify = () => listeners.forEach((l) => l());
function setAccount(next: Partial<Account>) {
  account = { ...account, ...next };
  notify();
}
function mark(on: boolean) {
  try {
    if (on) localStorage.setItem(ACCOUNT_KEY, "1");
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* 저장소가 막힌 브라우저: 로그인 표시가 안 남아 다음 방문에는 로그아웃으로 보임 */
  }
}
const marked = () => {
  try {
    return localStorage.getItem(ACCOUNT_KEY) === "1";
  } catch {
    return false;
  }
};

type Reply = { ok: true; plans: SavedPlan[]; moved?: string[] } | { ok: false; reason: string };
function goOut() {
  era++;
  loading = null;
  setAccount(OUT);
}

async function call(method: "GET" | "POST" | "DELETE", body?: object): Promise<Reply> {
  const mine = era;
  try {
    const res = await fetch("/api/plans", { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    const data = await res.json();
    if (mine !== era) return { ok: false, reason: "login" };
    if (res.ok) return { ok: true, plans: data.plans ?? EMPTY, moved: data.moved };
    if (res.status === 401) {
      mark(false);
      goOut();
    }
    return { ok: false, reason: data.reason ?? "server" };
  } catch {
    return { ok: false, reason: "server" };
  }
}

/** 이 기기에 있던 일정을 계정으로 옮기고, 옮긴 것만 이 기기에서 지움 (자리가 없으면 남음) */
async function moveLocal() {
  const local = localPlans();
  if (!local.length || account.plans.length >= SAVED_MAX) return;
  const r = await call("POST", { op: "import", plans: local });
  if (!r.ok || !r.moved) return;
  const moved = new Set(r.moved);
  writeSaved(localPlans().filter((s) => !moved.has(s.id)));
  setAccount({ plans: r.plans, moved: moved.size });
}

function refresh(): Promise<void> {
  if (loading) return loading;
  const job = (async () => {
    const r = await call("GET");
    if (r.ok) {
      loadedAt = Date.now();
      mark(true);
      setAccount({ status: "in", plans: r.plans });
      await moveLocal();
    } else if (r.reason !== "login") setAccount({ status: account.status === "in" ? "in" : "error" });
  })().finally(() => {
    if (loading === job) loading = null;
  });
  loading = job;
  return job;
}

const getAccount = () => account;
const getOut = () => OUT;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    // 로그인하고 돌아옴: 그 사이 다른 탭이 (아직 로그인 전이라) 표시를 지웠을 수 있음
    if (new URLSearchParams(window.location.search).has("plans")) mark(true);
    if (marked()) {
      account = { ...OUT, status: "loading" };
      void refresh();
    }
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === SAVED_KEY || e.key === null) cb(); // 다른 탭의 변경
    if (e.key !== ACCOUNT_KEY && e.key !== null) return;
    if (marked()) void refresh(); // 다른 탭에서 로그인
    else if (account.status !== "out") goOut(); // 다른 탭에서 로그아웃
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** 다른 기기에서 고쳤을 수 있으니 화면에 다시 돌아오면 새로 불러옴 */
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && (account.status === "error" || (account.status === "in" && Date.now() - loadedAt > STALE))) void refresh();
  });

export async function login(provider: LoginProvider, lang: string): Promise<boolean> {
  mark(true);
  try {
    await signIn(provider, { redirectTo: `/${lang}?plans` });
    return true;
  } catch {
    mark(false);
    return false;
  }
}

/** 로그아웃: 이 기기 화면에서 계정 일정이 사라짐 (서버에는 남음) */
export async function logout(): Promise<boolean> {
  try {
    await signOut({ redirect: false });
    const session = await (await fetch("/api/auth/session")).json();
    if (session?.uid) return false; // 쿠키가 남았는데 로그아웃된 것처럼 보이지 않게
  } catch {
    return false;
  }
  mark(false);
  goOut();
  return true;
}

/** 탈퇴: 서버에 저장한 것을 모두 지우고 로그아웃 */
export async function leave(): Promise<boolean> {
  const r = await call("DELETE");
  return r.ok && logout();
}

/* ───────────── 저장·이름 바꾸기·삭제 (계정이면 서버, 아니면 이 브라우저) ───────────── */

function commit(next: SavedPlan[]): boolean {
  const ok = writeSaved(next);
  if (ok) notify();
  return ok;
}

async function onServer(body: object): Promise<Reply> {
  const r = await call("POST", body);
  if (r.ok) setAccount({ plans: r.plans });
  return r;
}

const REASONS = ["full", "missing", "login"] as const;
export type SaveResult = { ok: true; id: string } | { ok: false; reason: "full" | "missing" | "blocked" | "login" | "server" };

export const newPlanId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** newId 는 저장 창마다 하나: 서버에는 저장됐는데 답만 끊겨 다시 눌러도 같은 일정이 두 개가 되지 않게. 새로 저장(overwriteId 없음) 또는 덮어쓰기. 다른 탭·기기에서 바뀌었을 수 있어 항상 지금 저장값 기준으로 */
async function save(name: string, snap: PlanSnapshot, newId: string, overwriteId?: string): Promise<SaveResult> {
  await loading;
  const id = overwriteId ?? newId;
  if (onAccount()) {
    const r = await onServer({ op: "save", id, name, snap, overwrite: !!overwriteId });
    if (r.ok) return { ok: true, id };
    const reason = REASONS.find((x) => x === r.reason) ?? "server";
    if (reason === "server") setAccount({ status: "error" }); // 다시 누르면 이 브라우저에 저장됨
    return { ok: false, reason };
  }
  const next = overwriteId ? overwriteSaved(localPlans(), id, name, snap) : addSaved(localPlans(), id, name, snap);
  if (!next) return { ok: false, reason: overwriteId ? "missing" : "full" };
  return commit(next) ? { ok: true, id } : { ok: false, reason: "blocked" };
}

async function rename(id: string, name: string): Promise<boolean> {
  if (onAccount()) return (await onServer({ op: "rename", id, name })).ok;
  return commit(renameSaved(localPlans(), id, name));
}

async function remove(id: string): Promise<boolean> {
  if (!onAccount()) return commit(removeSaved(localPlans(), id));
  const { ok } = await onServer({ op: "remove", id });
  if (ok) void moveLocal(); // 자리가 났으니 이 기기에 남아 있던 것을 옮김
  return ok;
}

/** 저장한 일정 목록 (저장한 순서). 로그인했으면 계정의 일정 */
export function useSavedPlans() {
  const local = useSyncExternalStore(subscribe, localPlans, () => EMPTY);
  const { status, plans, moved } = useSyncExternalStore(subscribe, getAccount, getOut);
  return { list: status === "out" || status === "error" ? local : plans, status, moved, /** 자리가 없어 이 기기에 남은 수 */ left: status === "in" ? local.length : 0, save, rename, remove, retry: refresh };
}
