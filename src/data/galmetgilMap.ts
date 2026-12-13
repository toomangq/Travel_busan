// 자동 생성 파일 — scripts/galmetgil/build.mjs (직접 고치지 말 것)
// 갈맷길 안내도(Galmetgil.pdf 1페이지, 부산광역시) 딥줌 타일 정보. 타일: /galmetgil/map_files/<레벨>/<열>_<행>.webp
export const GALMETGIL_MAP = {
  width: 7852,
  height: 6130,
  tileSize: 512,
  overlap: 1,
  maxLevel: 13,
  tileBase: "/galmetgil/map_files",
  preview: "/galmetgil/preview.webp",
  signs: { src: "/galmetgil/signs.webp", width: 800, height: 1455 },
  /** 코스 안내 그림: courseBase/<코스 번호>.webp (크기는 galmetgilCourses.ts 의 칸 수 × COURSE_GRID) */
  courseBase: "/galmetgil/courses",
} as const;
