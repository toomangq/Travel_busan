// 갈맷길 구간 → 코스 안내(Galmetgil.pdf 2페이지) 연결 정보 (손으로 짚은 값)
//
// - 지도(1페이지): 'N-N구간' 표식 자리. 원본 그림(8976×6130) 좌표로 적고, 쓸 때 왼쪽 띠(STRIP_W)를 뺌
//   (scripts/galmetgil/build.mjs 의 STRIP_W 와 같아야 함)
// - 오른쪽 아래 '갈맷길 스탬프 찍는 곳' 표의 'N-N 코스' 표식도 같은 카드로 연결 (바둑판 규칙)
// - 코스 안내(2페이지): 가로 8칸(1122px) × 세로 3줄(2043px) 바둑판. 한 칸 = 한 구간.
//   코스 그림은 build.mjs 가 그 코스의 칸들을 잘라 줄별로 위아래로 붙여 만듦(6코스만 두 줄)
// - 구간 강조 상자: 칸 안 'N-N COURSE' 안내 칸(소요시간·설명·팁·사진) 자리, 모든 칸이 같음

export const STRIP_W = 1124;

/** 2페이지 바둑판 칸 크기(원본 px)와 코스 그림 축소 배율 */
export const COURSE_GRID = { col: 1122, row: 2043, scale: 0.5 } as const;

/** 칸 안 'N-N COURSE' 안내 칸 (칸 왼쪽 위 기준, 원본 px) */
export const COURSE_BOX = { x: 48, y: 752, w: 1030, h: 1232 } as const;

export type GalmetgilCourse = {
  course: number;
  /** 2페이지에서 이 코스가 차지하는 칸: 줄(0~2)마다 열 번호. 구간은 이 순서대로 한 칸씩 */
  parts: { row: number; cols: number[] }[];
};

export const GALMETGIL_COURSES: GalmetgilCourse[] = [
  { course: 1, parts: [{ row: 0, cols: [1, 2] }] },
  { course: 2, parts: [{ row: 0, cols: [3, 4] }] },
  { course: 3, parts: [{ row: 0, cols: [5, 6, 7] }] },
  { course: 4, parts: [{ row: 1, cols: [0, 1, 2] }] },
  { course: 5, parts: [{ row: 1, cols: [3, 4, 5] }] },
  { course: 6, parts: [{ row: 1, cols: [6, 7] }, { row: 2, cols: [0, 1] }] },
  { course: 7, parts: [{ row: 2, cols: [2, 3] }] },
  { course: 8, parts: [{ row: 2, cols: [4, 5] }] },
  { course: 9, parts: [{ row: 2, cols: [6, 7] }] },
];

export type GalmetgilSegment = {
  /** "6-1" */
  id: string;
  course: number;
  /** 시작 → 종점 (지도 오른쪽 아래 스탬프 표 기준) */
  from: string;
  to: string;
  /** 지도 위 'N-N구간' 표식 [x, y, w, h], 원본 그림 좌표 */
  mark: [number, number, number, number];
};

export const GALMETGIL_SEGMENTS: GalmetgilSegment[] = [
  { id: "1-1", course: 1, from: "임랑해수욕장", to: "기장군청", mark: [7933, 130, 312, 96] },
  { id: "1-2", course: 1, from: "기장군청", to: "송정해수욕장", mark: [6920, 1656, 309, 96] },
  { id: "2-1", course: 2, from: "송정해수욕장", to: "민락교", mark: [7413, 2810, 307, 93] },
  { id: "2-2", course: 2, from: "민락교", to: "오륙도 진입데크", mark: [5492, 2952, 309, 91] },
  { id: "3-1", course: 3, from: "오륙도 진입데크", to: "부산진시장", mark: [6167, 3850, 301, 91] },
  { id: "3-2", course: 3, from: "부산진시장", to: "절영해안산책로 관리센터", mark: [5075, 3212, 301, 91] },
  { id: "3-3", course: 3, from: "절영해안산책로 관리센터", to: "아미르공원", mark: [4995, 4113, 320, 93] },
  { id: "4-1", course: 4, from: "절영해안산책로 관리센터", to: "감천항", mark: [4891, 4772, 306, 90] },
  { id: "4-2", course: 4, from: "감천항", to: "몰운대", mark: [3904, 4078, 307, 96] },
  { id: "4-3", course: 4, from: "몰운대", to: "낙동강 하굿둑", mark: [3284, 5183, 306, 96] },
  { id: "5-1", course: 5, from: "낙동강 하굿둑", to: "신호항", mark: [3762, 3723, 307, 95] },
  { id: "5-2", course: 5, from: "신호항", to: "지양곡", mark: [2044, 4022, 307, 93] },
  { id: "5-3", course: 5, from: "지양곡", to: "천가교", mark: [1350, 5146, 302, 93] },
  { id: "6-1", course: 6, from: "낙동강 하굿둑", to: "도시철도 구포역", mark: [3382, 3544, 306, 93] },
  { id: "6-2", course: 6, from: "도시철도 구포역", to: "주례정", mark: [3730, 2253, 302, 91] },
  { id: "6-3", course: 6, from: "주례정", to: "어린이대공원", mark: [4572, 2847, 307, 90] },
  { id: "6-4", course: 6, from: "도시철도 구포역", to: "금정산성 동문", mark: [4285, 1975, 304, 86] },
  { id: "7-1", course: 7, from: "어린이대공원", to: "금정산성 동문", mark: [5148, 2717, 312, 93] },
  { id: "7-2", course: 7, from: "금정산성 동문", to: "상현마을", mark: [4744, 1450, 301, 95] },
  { id: "8-1", course: 8, from: "상현마을", to: "동천교", mark: [5362, 1001, 309, 89] },
  { id: "8-2", course: 8, from: "동천교", to: "민락교", mark: [5963, 2049, 307, 91] },
  { id: "9-1", course: 9, from: "상현마을", to: "이곡마을", mark: [5825, 888, 297, 94] },
  { id: "9-2", course: 9, from: "이곡마을", to: "기장군청", mark: [6797, 785, 307, 89] },
];

/** '갈맷길 스탬프 찍는 곳' 표의 'N-N 코스' 표식: 코스마다 한 줄, 구간마다 한 칸 (원본 그림 좌표) */
const STAMP = { x0: 6940, y0: 3544, dx: 484, dy: 270, w: 258, h: 60 } as const;

/** 구간의 지도 위 표식 자리들 (잘라 낸 지도 좌표) — 구간 표식 + 스탬프 표 */
export function segmentHotspots(seg: GalmetgilSegment): [number, number, number, number][] {
  const [x, y, w, h] = seg.mark;
  const n = Number(seg.id.split("-")[1]) - 1;
  return [
    [x - STRIP_W, y, w, h],
    [STAMP.x0 + n * STAMP.dx - STRIP_W, STAMP.y0 + (seg.course - 1) * STAMP.dy, STAMP.w, STAMP.h],
  ];
}

/** 코스 그림 안에서 구간 강조 상자 [x, y, w, h] (코스 그림 픽셀 = 원본 × scale) */
export function segmentBox(seg: GalmetgilSegment): [number, number, number, number] {
  const c = GALMETGIL_COURSES.find((k) => k.course === seg.course)!;
  let idx = Number(seg.id.split("-")[1]) - 1;
  for (let p = 0; p < c.parts.length; p++) {
    const part = c.parts[p];
    if (idx < part.cols.length) {
      const s = COURSE_GRID.scale;
      return [(idx * COURSE_GRID.col + COURSE_BOX.x) * s, (p * COURSE_GRID.row + COURSE_BOX.y) * s, COURSE_BOX.w * s, COURSE_BOX.h * s];
    }
    idx -= part.cols.length;
  }
  throw new Error(`구간 ${seg.id} 이 코스 ${seg.course} 칸 수를 넘음`);
}
