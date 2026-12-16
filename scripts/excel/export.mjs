// 지금 앱에 들어 있는 명소 데이터(src/data/attractions.ts)를 엑셀 파일(data/attractions.xlsx)로 내보냅니다.
// 실행: npm run data:export            (엑셀 파일이 이미 있으면 멈춤)
//       npm run data:export -- --force (덮어쓰기)
//
// 평소에는 엑셀이 원본입니다. 엑셀을 고친 뒤 npm run data:import 로 앱 데이터에 반영하세요.
// 이 스크립트는 처음 엑셀을 만들 때나, 앱 데이터를 코드로 직접 고친 뒤 엑셀에 다시 맞출 때만 씁니다.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ExcelJS from "exceljs";
import { readLangSheet, writeLangSheet } from "./lang-sheets.mjs";
import { COLUMNS, LANG_SHEETS, CATEGORY_SHEET, GUIDE_SHEET, MAIN_SHEET, XLSX_PATH, ROOT, FONT } from "./schema.mjs";

const { ATTRACTIONS } = await import(pathToFileURL(path.join(ROOT, "src/data/attractions.ts")).href);
const { CATEGORIES } = await import(pathToFileURL(path.join(ROOT, "src/data/categories.ts")).href);

if (fs.existsSync(XLSX_PATH) && !process.argv.includes("--force")) {
  console.error(`${path.relative(ROOT, XLSX_PATH)} 이(가) 이미 있습니다. 덮어쓰려면 --force 를 붙이세요.`);
  process.exit(1);
}

// 주소·위경도가 비어 있으면 카카오 검색 결과로 채움 (다른 곳이 잡힌 경우는 제외)
const KAKAO_FILE = path.join(ROOT, "scripts/verify-locations/kakao-results.json");
const kakao = fs.existsSync(KAKAO_FILE) ? JSON.parse(fs.readFileSync(KAKAO_FILE, "utf8")) : {};
const KAKAO_WRONG = new Set(["달맞이길", "동래읍성", "롯데 프리미엄 아울렛", "레이어스 호텔", "해운대시장", "부산커피박물관"]);
function kakaoInfo(a) {
  const r = kakao[a.id]?.name === a.name ? kakao[a.id].result : null;
  if (!r || KAKAO_WRONG.has(a.name) || r.score < 0.7) return {};
  const address = r.roadAddress || r.address;
  if (!address?.startsWith("부산")) return {};
  return { address, lat: +r.lat.toFixed(6), lng: +r.lng.toFixed(6) };
}

// 예전 데이터는 지역번호 051을 뺀 번호였음 → 전체 번호로
const fullPhone = (p) => (!p ? null : /^(0|1\d{3}-)/.test(p) ? p : `051-${p}`);

// 외국어 시트는 앱 데이터에 없는 칸(이름 출처·메모·번역 기준)이 있어 지금 엑셀의 것을 그대로 옮김
const langRows = new Map();
if (fs.existsSync(XLSX_PATH)) {
  const old = new ExcelJS.Workbook();
  await old.xlsx.readFile(XLSX_PATH);
  for (const { sheet } of LANG_SHEETS) {
    const rows = readLangSheet(old.getWorksheet(sheet));
    if (rows.length) langRows.set(sheet, rows);
  }
}

const labelOf = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const wb = new ExcelJS.Workbook();
wb.creator = "Travel Busan";

// ── 명소 시트 ──────────────────────────────────────────
const ws = wb.addWorksheet(MAIN_SHEET, { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
for (const a of ATTRACTIONS) {
  const k = kakaoInfo(a);
  ws.addRow({
    ...a,
    category: labelOf[a.category],
    phone: fullPhone(a.phone),
    address: a.address ?? k.address ?? null,
    lat: a.lat ?? k.lat ?? null,
    lng: a.lng ?? k.lng ?? null,
    featured: a.featured ? "Y" : null,
    approximate: a.approximate ? "Y" : null,
  });
}
const last = ws.rowCount;

ws.getRow(1).height = 30;
COLUMNS.forEach((c, i) => {
  const col = ws.getColumn(i + 1);
  const head = ws.getCell(1, i + 1);
  head.font = { name: FONT, bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.group === "card" ? "FFE07A2F" : c.group === "map" ? "FF6B7A8F" : "FF4A3426" } };
  head.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  head.note = c.note;
  col.alignment = { vertical: "top", wrapText: c.key === "description" || c.key === "address" };
  if (c.numFmt) col.numFmt = c.numFmt;
  for (let r = 2; r <= last; r++) {
    const cell = ws.getCell(r, i + 1);
    cell.font = { name: FONT };
    if (c.group === "card") cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF6E5" } };
    if (c.key === "id") cell.font = { name: FONT, color: { argb: "FF888888" } };
    if (c.validation) cell.dataValidation = c.validation;
  }
});
ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: last, column: COLUMNS.length } };

for (const [sheet, rows] of langRows) writeLangSheet(wb, sheet, rows);

// ── 분류 시트 (분류 칸의 드롭다운 목록) ─────────────────
const cs = wb.addWorksheet(CATEGORY_SHEET);
cs.columns = [
  { header: "코드", key: "id", width: 16 },
  { header: "분류 이름", key: "label", width: 22 },
  { header: "색", key: "color", width: 12 },
];
for (const c of CATEGORIES) {
  const row = cs.addRow(c);
  row.getCell(3).fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${c.color.slice(1)}` } };
  row.getCell(3).font = { name: FONT, color: { argb: "FFFFFFFF" } };
}
cs.getRow(1).font = { name: FONT, bold: true };
cs.eachRow((row, r) => r > 1 && row.eachCell((cell, n) => n < 3 && (cell.font = { name: FONT })));
cs.addRow([]);
cs.addRow(["※ 분류를 추가·변경하려면 src/data/categories.ts 를 고쳐야 합니다(색, 아이콘 포함)."]).font = {
  name: FONT,
  italic: true,
  color: { argb: "FF888888" },
};

// ── 사용법 시트 ────────────────────────────────────────
const gs = wb.addWorksheet(GUIDE_SHEET);
gs.getColumn(1).width = 18;
gs.getColumn(2).width = 90;
const line = (a, b, style) => {
  const row = gs.addRow([a, b]);
  row.font = { name: FONT, ...style };
  row.alignment = { vertical: "top", wrapText: true };
  return row;
};
line("부산 여행 지도 — 명소 데이터", "", { bold: true, size: 14 });
line("", "이 파일이 명소 정보의 원본입니다. 고친 뒤 저장하고 터미널에서 npm run data:import 를 실행하면 앱에 반영됩니다.");
line("", "(npm run dev / npm run build 를 실행할 때도 자동으로 반영됩니다.)");
line("", "");
line("칸 색", "주황 머리글 = 카드에 보이는 정보(자유롭게 수정) · 갈색 = 기본 정보 · 회색 = 지도 위치(바꿀 때 주의)", { bold: true });
line("", "");
line("항목", "설명", { bold: true });
for (const c of COLUMNS) line(c.header, c.note);
line("", "");
line("작성 예시", "아래 형식을 참고하세요 (실제 데이터가 아니라 예시입니다).", { bold: true });
line("특징", "부산타워가 있는 도심 속 공원. 전망대에서 부산항과 영도가 한눈에 보인다.");
line("추천도", "쓰지 않음 (비워 둠, 카드에 표시 안 함)");
line("사진", "(빈칸)  →  public/images/attractions/명소 이름.jpg 를 자동으로 사용 (예: 용두산공원.jpg). 사진만 바꾸려면 이 파일을 같은 이름으로 바꿔 넣으세요.");
line("", "attractions/용두산공원_야경.jpg  →  public/images 안의 다른 파일을 사용");
line("", "https://example.com/photo.jpg  →  인터넷 주소의 사진을 그대로 사용");
line("사진 출처", "관광공사 사진: 한국관광공사 (공공누리) · 위키미디어 사진: 작가 / 라이선스 (위키미디어 공용). 직접 찍은 사진이면 지우거나 본인 이름을 적으세요.");
line("", "");
line("새 명소 추가", "맨 아래 줄에 ID(예: p166, 겹치지 않게)·이름·분류·지도 X·지도 Y 를 반드시 넣어 주세요.");
line("", "지도 X·Y는 지도 그림(가로 1600 × 세로 1446) 위의 위치입니다. 비슷한 곳에 있는 명소의 값을 참고하세요.");
line("외국어 시트", "이름·주소·특징을 고치면 영어·일본어·중국어(번체)·중국어(간체) 시트도 함께 고치고, 그 줄의 '번역 기준' 칸에 고친 한국어를 넣어 주세요. 안 맞으면 가져오기가 멈추고 어느 곳인지 알려 줍니다.");
line("삭제", "줄을 통째로 지우면 지도에서도 사라집니다.");

fs.mkdirSync(path.dirname(XLSX_PATH), { recursive: true });
await wb.xlsx.writeFile(XLSX_PATH);
console.log(`${path.relative(ROOT, XLSX_PATH)} 에 ${ATTRACTIONS.length}곳을 내보냈습니다.`);
