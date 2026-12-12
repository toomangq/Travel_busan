/**
 * 교통 거점 4곳: 부산역(KTX)·부전역(KTX)·김해공항·부산종합버스터미널.
 * 카드 없이 지도에만 표시하는 곳이라 명소 엑셀(attractions.xlsx)과 별개로 둔다.
 * lat/lng 는 카카오 로컬 API(키워드 검색) 결과. x,y 는 지도 좌표(viewBox 0 0 1600 1446)로,
 * 일러스트 지도가 도심을 과장해 그린 것이라 같은 곳의 도시철도 역 좌표(busanSubway.ts)에 맞춰 잡음.
 */
export type HubKind = "station" | "airport" | "bus";

export type TransportHub = {
  id: string;
  name: string;
  kind: HubKind;
  x: number;
  y: number;
  lat: number;
  lng: number;
  /** 축소 상태 이름표 위치 (기본: 그림 아래). 구·군 이름을 가릴 때 옆으로 */
  labelSide?: "right";
};

export const TRANSPORT_HUBS: TransportHub[] = [
  // 도시철도 1호선 부산역(693.8, 1033.2)의 동쪽 (KTX 승강장은 지하철역보다 동쪽, 경도 +0.002°)
  { id: "h-busan-stn", name: "부산역 KTX", kind: "station", x: 702, y: 1030, lat: 35.1152, lng: 129.0415, labelSide: "right" },
  // 동해선 부전역(775.2, 793.1)·1호선 부전역(786.4, 803.4) 사이
  { id: "h-busanjin-stn", name: "부전역 KTX", kind: "station", x: 779, y: 797, lat: 35.1646, lng: 129.0601 },
  // 경전철 공항역(339, 758.6)의 서쪽 (국제선청사)
  { id: "h-airport", name: "김해공항", kind: "airport", x: 331, y: 761, lat: 35.1725, lng: 128.9468 },
  // 1호선 노포역(910.9, 225.4)의 북동쪽
  { id: "h-bus-terminal", name: "부산종합버스터미널", kind: "bus", x: 914, y: 221, lat: 35.2848, lng: 129.0955 },
];

/** 이 확대 배율(x1.0 = 전체 보기)부터는 그림이 사라지고 다른 명소처럼 점·이름표로만 표시 */
export const HUB_ART_MAX_ZOOM = 5;
