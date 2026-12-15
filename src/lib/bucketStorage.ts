import type { Place } from "@/types/place";

/**
 * 버킷리스트 저장소. 지금은 localStorage, 나중에 로그인을 붙이면
 * 이 파일의 load/save만 서버 API 호출로 바꾸면 화면 코드는 그대로 쓸 수 있다.
 */
/** place: 지도에 없는 곳은 검색 결과를 함께 저장 (앱 명소는 id만) */
export type BucketItem = { id: string; addedAt: number; place?: Place };
export type BucketData = { v: 1; items: BucketItem[] };

export const BUCKET_KEY = "travel-busan:bucket";
/** 담기 상한 (AI 스케줄·카카오 API 호출량 대비) */
export const BUCKET_MAX = 30;

/** 저장값에서 모양이 맞는 항목만 (버킷·저장한 일정 공통) */
export function parseItems(raw: unknown): BucketItem[] {
  if (!Array.isArray(raw)) return [];
  return (raw as BucketItem[]).filter(
    (i) =>
      typeof i?.id === "string" &&
      typeof i?.addedAt === "number" &&
      (i.place === undefined || (typeof i.place?.name === "string" && Number.isFinite(i.place.lat) && Number.isFinite(i.place.lng))),
  );
}

export function loadBucket(): BucketItem[] {
  try {
    const raw = localStorage.getItem(BUCKET_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw) as Partial<BucketData>;
    return data.v === 1 ? parseItems(data.items) : [];
  } catch {
    return []; // 저장소가 막혔거나(시크릿 모드 등) 깨진 값
  }
}

export function saveBucket(items: BucketItem[]) {
  try {
    localStorage.setItem(BUCKET_KEY, JSON.stringify({ v: 1, items } satisfies BucketData));
  } catch {
    /* 용량 초과·저장 금지: 이번 방문 동안은 메모리 상태로만 동작 */
  }
}
