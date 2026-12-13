import { ATTRACTIONS } from "../data/attractions.ts";

/**
 * 위도·경도 → 그림 지도 좌표. 지도가 실제 비율과 달라 하나의 식으로는 안 되므로,
 * 가까운 명소 10곳의 (실제 위치 → 지도 좌표) 관계를 거리 가중 선형식으로 맞춰 환산한다.
 * 대략적인 값: 명소를 하나씩 빼고 시험했을 때 오차 중앙값 약 21, 90%가 51 이내 (지도 폭 1600)
 */
const NEIGHBORS = 10;
const ANCHORS = ATTRACTIONS.flatMap((a) => (a.lat != null && a.lng != null ? [{ lat: a.lat, lng: a.lng, x: a.x, y: a.y }] : []));

/** 3원 연립방정식 (가우스 소거) */
function solve(m: number[][], v: number[]) {
  for (let i = 0; i < 3; i++) {
    for (let r = i + 1; r < 3; r++) {
      const f = m[r][i] / m[i][i];
      for (let c = i; c < 3; c++) m[r][c] -= f * m[i][c];
      v[r] -= f * v[i];
    }
  }
  const s = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    let t = v[i];
    for (let c = i + 1; c < 3; c++) t -= m[i][c] * s[c];
    s[i] = t / m[i][i];
  }
  return s;
}

export function latLngToMap(lat: number, lng: number): { x: number; y: number } {
  // 부산 위도에서 경도 1° ≈ 91km, 위도 1° ≈ 111km
  const near = ANCHORS.map((a) => {
    const dx = (a.lng - lng) * 91;
    const dy = (a.lat - lat) * 111;
    return { a, dx, dy, d: Math.hypot(dx, dy) };
  })
    .sort((p, q) => p.d - q.d)
    .slice(0, NEIGHBORS);

  const fit = (key: "x" | "y") => {
    const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const v = [0, 0, 0];
    for (const n of near) {
      const w = 1 / (n.d * n.d + 0.04);
      const row = [1, n.dx, n.dy];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) m[i][j] += w * row[i] * row[j];
        v[i] += w * row[i] * n.a[key];
      }
    }
    // 이웃이 한 줄로 늘어선 곳에서도 값이 튀지 않게 기울기를 살짝 눌러 둠
    m[1][1] += 0.5;
    m[2][2] += 0.5;
    return solve(m, v)[0]; // 기준점(찾는 곳)에서의 값
  };

  return { x: fit("x"), y: fit("y") };
}

/** 지도 좌표 → 위도·경도 (실제 좌표가 없는 명소용): 지도에서 가까운 명소들의 거리 가중 평균 이동량 */
export function mapToLatLng(x: number, y: number): { lat: number; lng: number } {
  const near = ANCHORS.map((a) => ({ a, d: Math.hypot(a.x - x, a.y - y) }))
    .sort((p, q) => p.d - q.d)
    .slice(0, 4);
  let lat = 0;
  let lng = 0;
  let total = 0;
  for (const { a, d } of near) {
    const w = 1 / (d * d + 25);
    lat += w * a.lat;
    lng += w * a.lng;
    total += w;
  }
  return { lat: lat / total, lng: lng / total };
}
