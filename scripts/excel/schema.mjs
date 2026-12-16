// 엑셀 파일(data/attractions.xlsx)의 시트·열 구성. export.mjs 와 import.mjs 가 함께 씁니다.
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const XLSX_PATH = path.join(ROOT, "data/attractions.xlsx");
export const OUT_TS = path.join(ROOT, "src/data/attractions.ts");
export const MAIN_SHEET = "명소";
export const CATEGORY_SHEET = "분류";
export const GUIDE_SHEET = "사용법";
export const FONT = "맑은 고딕";

/**
 * group: base(기본 정보) · card(카드에 보이는 정보) · map(지도 위치)
 * type: 가져올 때 값 변환 방식
 */
export const COLUMNS = [
  { key: "id", header: "ID", width: 8, group: "base", type: "id", note: "명소 고유 번호 (예: p001). 다른 명소와 겹치면 안 되고, 정해진 뒤에는 바꾸지 마세요." },
  { key: "name", header: "이름", width: 26, group: "base", type: "text", required: true, note: "지도 이름표와 카드 제목에 보이는 이름" },
  {
    key: "category",
    header: "분류",
    width: 20,
    group: "base",
    type: "category",
    required: true,
    note: "목록에서 고르세요 ('분류' 시트 참고). 마커 색과 아이콘이 분류에 따라 정해집니다.",
    validation: { type: "list", allowBlank: false, formulae: ["'분류'!$B$2:$B$40"], showErrorMessage: true, errorTitle: "분류", error: "'분류' 시트에 있는 이름을 고르세요." },
  },
  {
    key: "featured",
    header: "주요 명소",
    width: 10,
    group: "base",
    type: "flag",
    note: "주요 명소면 Y. 지도에서 별 마커와 파란 이름표로 강조되고, 카드에 추천 별이 붙습니다.",
    validation: { type: "list", allowBlank: true, formulae: ['"Y"'], showErrorMessage: true, errorTitle: "주요 명소", error: "Y 또는 빈칸으로 두세요." },
  },
  { key: "phone", header: "전화번호", width: 16, group: "card", type: "text", note: "지역번호까지 넣어 주세요 (예: 051-860-7820)" },
  { key: "address", header: "주소", width: 34, group: "card", type: "text", note: "카드에 보이는 주소. 처음 값은 카카오 장소 검색 결과(도로명 주소)입니다." },
  { key: "description", header: "특징", width: 50, group: "card", type: "text", note: "카드에 보이는 소개 글. 한두 문장이 적당합니다." },
  {
    key: "rating",
    header: "추천도",
    width: 9,
    group: "card",
    type: "rating",
    note: "1~5 사이 정수. 카드에 별(★)로 보입니다. 비워 두면 표시하지 않습니다.",
    validation: { type: "whole", operator: "between", allowBlank: true, formulae: [1, 5], showErrorMessage: true, errorTitle: "추천도", error: "1~5 사이 정수를 넣으세요." },
  },
  { key: "image", header: "사진", width: 26, group: "card", type: "image", note: "비워 두면 public/images/attractions 폴더의 '명소 이름.jpg'(png, webp도 됨)를 자동으로 씁니다. 다른 파일을 쓰려면 public/images 안의 파일 경로(예: attractions/용두산공원2.jpg)나 https:// 사진 주소를 적으세요." },
  { key: "imageCredit", header: "사진 출처", width: 34, group: "card", type: "text", note: "카드 사진 아래에 작게 보이는 출처. 사진을 직접 찍은 사진으로 바꿨다면 지우거나 고쳐 주세요." },
  { key: "lat", header: "위도", width: 11, group: "card", type: "number", numFmt: "0.000000", note: "실제 위치(위도). 카드의 '카카오맵에서 보기' 링크에 씁니다. 처음 값은 카카오 장소 검색 결과입니다." },
  { key: "lng", header: "경도", width: 11, group: "card", type: "number", numFmt: "0.000000", note: "실제 위치(경도)" },
  { key: "grid", header: "원본 지도 격자", width: 12, group: "map", type: "text", note: "원본 관광지도(PDF)의 격자 위치 (예: C5). 여러 개면 쉼표로 구분" },
  {
    key: "x",
    header: "지도 X",
    width: 9,
    group: "map",
    type: "number",
    required: true,
    note: "지도 그림 위의 가로 위치 (0~1600). 그림 지도라 위도·경도와는 다른 값입니다.",
    validation: { type: "decimal", operator: "between", allowBlank: false, formulae: [0, 1600], showErrorMessage: true, errorTitle: "지도 X", error: "0~1600 사이 숫자를 넣으세요." },
  },
  {
    key: "y",
    header: "지도 Y",
    width: 9,
    group: "map",
    type: "number",
    required: true,
    note: "지도 그림 위의 세로 위치 (0~1446)",
    validation: { type: "decimal", operator: "between", allowBlank: false, formulae: [0, 1446], showErrorMessage: true, errorTitle: "지도 Y", error: "0~1446 사이 숫자를 넣으세요." },
  },
  {
    key: "approximate",
    header: "대략적 위치",
    width: 10,
    group: "map",
    type: "flag",
    note: "지도 위치가 추정치면 Y. 카드에 '대략적인 위치입니다'가 보입니다.",
    validation: { type: "list", allowBlank: true, formulae: ['"Y"'], showErrorMessage: true, errorTitle: "대략적 위치", error: "Y 또는 빈칸으로 두세요." },
  },
];

/**
 * 외국어 시트 (언어마다 하나). 한국어를 고치면 이 시트들도 함께 고칠 것.
 * '번역 기준 …' 칸은 번역할 때의 한국어 — 지금 한국어와 다르면 번역이 옛 글이라는 뜻이라 가져오기가 멈춤
 */
export const LANG_SHEETS = [
  { lang: "en", sheet: "영어" },
  { lang: "ja", sheet: "일본어" },
  { lang: "zh-TW", sheet: "중국어(번체)" },
  { lang: "zh-CN", sheet: "중국어(간체)" },
];
export const LANG_COLUMNS = [
  { key: "id", header: "ID", width: 8 },
  { key: "name", header: "이름", width: 34 },
  { key: "address", header: "주소", width: 40 },
  { key: "description", header: "특징", width: 70 },
  { key: "nameSource", header: "이름 출처", width: 12 },
  { key: "note", header: "메모", width: 40 },
  { key: "koName", header: "번역 기준 이름", width: 24 },
  { key: "koAddress", header: "번역 기준 주소", width: 34 },
  { key: "koDescription", header: "번역 기준 특징", width: 60 },
];
export const langOut = (lang) => path.join(ROOT, `src/data/i18n/attractions.${lang}.ts`);

/** 명소 사진 폴더: 사진 칸이 비어 있으면 이 폴더의 "<명소 이름>.jpg|jpeg|png|webp" 를 자동으로 씀 */
export const PHOTO_DIR = path.join(ROOT, "public/images/attractions");
export const PHOTO_URL = "/images/attractions";
export const PHOTO_EXTS = [".jpg", ".jpeg", ".png", ".webp"];
/** 명소 이름 → 사진 파일 이름(확장자 제외). 파일 이름에 못 쓰는 글자만 바꿈 */
export const photoBase = (name) => name.replace(/[\\/:*?"<>|]/g, "_").trim();
