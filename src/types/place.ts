/** 지도에 없는 곳: 한국관광공사 TourAPI 검색 결과 (저장해도 되는 공공데이터) */
export type Place = {
  /** "tour:<contentid>" (앱 명소 id와 겹치지 않게) */
  id: string;
  name: string;
  /** 관광지·음식점 같은 종류 */
  type: string;
  address: string;
  lat: number;
  lng: number;
  image?: string;
};
