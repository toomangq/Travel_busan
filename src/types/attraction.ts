export type CategoryId =
  | "sights"
  | "parks"
  | "beaches"
  | "themeparks"
  | "culture-spaces"
  | "streets"
  | "performance"
  | "museums"
  | "temples"
  | "hotels"
  | "duty-free"
  | "shopping"
  | "markets";

export type Category = {
  id: CategoryId;
  /** 색인 목록의 분류 이름 */
  label: string;
  /** 색인 목록 머리띠 색 */
  color: string;
  icon: string;
  /** 이름표가 겹칠 때 먼저 보여줄 순서 (작을수록 우선) */
  priority: number;
};

export type Attraction = {
  id: string;
  name: string;
  category: CategoryId;
  /** 주요 명소: 별 마커·파란 이름표·카드 추천 별로 강조 */
  featured?: boolean;
  /** 지역번호 포함 (예: "051-860-7820") */
  phone: string | null;
  /** 원본 지도 격자 (예: "C5", "D4,E4") */
  grid: string | null;
  /** 카드에 보이는 주소 */
  address?: string;
  /** 카드에 보이는 소개 글 */
  description?: string;
  /** 추천도 1~5 */
  rating?: number;
  /** 사진 경로("/images/p001.jpg") 또는 https 주소 */
  image?: string;
  /** 사진 출처 (카드 사진 아래 작게 표시) */
  imageCredit?: string;
  /** 실제 위치 (카카오맵 링크용) */
  lat?: number;
  lng?: number;
  /** 지도 좌표 (viewBox 0 0 1600 1446) */
  x: number;
  y: number;
  /** 원본 지도에 이름표가 없어 주변 지명으로 위치를 추정한 경우 */
  approximate?: boolean;
};

export type District = {
  name: string;
  x: number;
  y: number;
};
