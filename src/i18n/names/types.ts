import type { CategoryId } from "@/types/attraction";
import type { SubwayLineId } from "@/data/busanSubway";

/** 추천 루트에서 화면에 보이는 글자 (없는 칸은 그 루트에 원래 없는 정보) */
export type RouteText = {
  title: string;
  description: string;
  period?: string;
  audience?: string;
  durationNote?: string;
  start?: string;
  startNote?: string;
  end?: string;
  /** Route.sections 의 label 과 같은 순서 */
  sections?: string[];
};

/**
 * 화면 문구(messages)가 아닌 '이름' 번역. 한국어는 원본 데이터를 그대로 쓰므로 파일이 없음.
 * 키가 한국어인 칸은 원본 데이터의 글자 그대로. 빠진 것은 npm run check:i18n 이 찾음
 */
export type Names = {
  categories: Record<CategoryId, string>;
  routeGroups: Record<"must-see" | "walking", string>;
  /** 루트 id → 글자 */
  routes: Record<string, RouteText>;
  /** "해운대구" → 이름 (districts.ts·zones.ts 의 16개) */
  districts: Record<string, string>;
  /** 역 이름("서면", "부산역" 등 busanSubway.ts·EXTRA_STATIONS 의 name) → 말풍선에 그대로 보일 이름 (en 은 "Seomyeon Station", ja 는 "西面(ソミョン)駅", zh 는 "西面站") */
  stations: Record<string, string>;
  lines: Record<SubwayLineId, string>;
  /** 교통 거점 id (transportHubs.ts) */
  hubs: Record<string, string>;
  /** 다리 이름: 광안대교·부산항대교·남항대교·수영2호교 */
  bridges: Record<string, string>;
  /** 갈맷길 구간의 시작·종점 (galmetgilCourses.ts 의 from·to) */
  trailPlaces: Record<string, string>;
  /** 공휴일 이름 (holidays.ts 값에서 대체공휴일(…)·가운뎃점을 뗀 기본 이름: 1월 1일, 설날 연휴, 설날, 추석 연휴, 추석, 삼일절 …) */
  holidays: Record<string, string>;
  /** visitDurations.ts 의 note 글자 → 번역 */
  visitNotes: Record<string, string>;
  /** api/places 의 장소 종류 (관광지·문화시설·축제·행사·레포츠·숙박·쇼핑·음식점) */
  placeTypes: Record<string, string>;
  /** 사진 출처에 나오는 한국어 조각 → 번역 (길이가 긴 조각부터 바꿔 넣음) */
  credits: Record<string, string>;
};
