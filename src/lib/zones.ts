/**
 * 부산 구·군과 생활권(동네). 일정 만들기에서 "하루는 한두 동네에서" 묶을 때 씀.
 * 순수 데이터·함수만 두어 Node 확인 스크립트에서도 바로 불러올 수 있게 함 (@/ 경로 안 씀).
 */

/** 구·군청 근처 좌표: 숙소 위치(구·군 단위) 출발점, 주소 없는 곳의 구·군 추정에 씀 */
export const DISTRICT_CENTERS: [string, number, number][] = [
  ["강서구", 35.2122, 128.9807],
  ["금정구", 35.2431, 129.0922],
  ["기장군", 35.2446, 129.2222],
  ["남구", 35.1366, 129.0844],
  ["동구", 35.1295, 129.0454],
  ["동래구", 35.2049, 129.0837],
  ["부산진구", 35.1629, 129.0532],
  ["북구", 35.1972, 128.9903],
  ["사상구", 35.1527, 128.991],
  ["사하구", 35.1045, 128.9749],
  ["서구", 35.0979, 129.0242],
  ["수영구", 35.1455, 129.1131],
  ["연제구", 35.1762, 129.0797],
  ["영도구", 35.0912, 129.0679],
  ["중구", 35.1062, 129.0324],
  ["해운대구", 35.1631, 129.1635],
];

/** 생활권 6개: 여행자가 하루에 묶어 다니기 좋은 범위 */
const ZONE_OF: Record<string, string> = {
  해운대구: "해운대·기장",
  기장군: "해운대·기장",
  수영구: "수영·남구",
  남구: "수영·남구",
  중구: "원도심",
  동구: "원도심",
  서구: "원도심",
  영도구: "원도심",
  사하구: "서부산",
  사상구: "서부산",
  강서구: "서부산",
  북구: "서부산",
  동래구: "동래·금정",
  금정구: "동래·금정",
  부산진구: "부산진·연제",
  연제구: "부산진·연제",
};

/** "부산 중구 …", "부산광역시 해운대구 …" → 구·군. 못 읽으면 좌표에서 가장 가까운 구·군청 */
export function districtOf(address: string | undefined, lat: number, lng: number): string {
  const [city, district] = (address ?? "").trim().split(/\s+/);
  if (city?.startsWith("부산") && district && district in ZONE_OF) return district;
  let best = DISTRICT_CENTERS[0][0];
  let bestD = Infinity;
  for (const [name, dlat, dlng] of DISTRICT_CENTERS) {
    const d = Math.hypot((lat - dlat) * 111, (lng - dlng) * 91);
    if (d < bestD) [best, bestD] = [name, d];
  }
  return best;
}

export const zoneOf = (district: string) => ZONE_OF[district] ?? district;
