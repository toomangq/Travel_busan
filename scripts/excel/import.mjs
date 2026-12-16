// 엑셀 파일(data/attractions.xlsx)을 읽어 앱 데이터(src/data/attractions.ts)를 만듭니다.
// 실행: npm run data:import   (npm run dev / build 전에도 자동 실행)
// 엑셀에 잘못된 값이 있으면 몇 번째 줄인지 알려 주고 앱 데이터는 바꾸지 않습니다.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ExcelJS from "exceljs";
import { COLUMNS, LANG_COLUMNS, LANG_SHEETS, MAIN_SHEET, OUT_TS, PHOTO_DIR, PHOTO_EXTS, PHOTO_URL, ROOT, XLSX_PATH, langOut, photoBase } from "./schema.mjs";

const rel = (p) => path.relative(ROOT, p);
if (!fs.existsSync(XLSX_PATH)) {
  console.error(`${rel(XLSX_PATH)} 이(가) 없습니다. npm run data:export 로 먼저 만드세요.`);
  process.exit(1);
}

const { CATEGORIES } = await import(pathToFileURL(path.join(ROOT, "src/data/categories.ts")).href);
const categoryId = new Map(CATEGORIES.flatMap((c) => [[c.label, c.id], [c.id, c.id]]));

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX_PATH);
const ws = wb.getWorksheet(MAIN_SHEET);
if (!ws) {
  console.error(`엑셀에 '${MAIN_SHEET}' 시트가 없습니다.`);
  process.exit(1);
}

/** 셀 값을 글자로 (서식 있는 글자, 링크, 수식 결과 포함) */
function cellText(v) {
  if (v == null) return "";
  if (typeof v === "object") {
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return cellText(v.result);
    if ("text" in v) return cellText(v.text);
    if ("hyperlink" in v) return String(v.hyperlink);
    return "";
  }
  return String(v);
}

// 머리글 이름으로 열을 찾음 (열 순서를 바꿔도 됨)
const colOf = {};
ws.getRow(1).eachCell((cell, n) => {
  const c = COLUMNS.find((c) => c.header === cellText(cell.value).trim());
  if (c) colOf[c.key] = n;
});
// 꼭 필요한 열이 없으면 멈추고, 나머지 열이 없으면 빈칸으로 봄 (예전 엑셀 호환)
const missingCols = COLUMNS.filter((c) => !colOf[c.key] && (c.required || c.type === "id")).map((c) => c.header);
const absent = COLUMNS.filter((c) => !colOf[c.key]).map((c) => c.header);
if (absent.length && !missingCols.length) console.warn(`주의: 엑셀에 이 열이 없어 빈칸으로 처리합니다: ${absent.join(", ")} (npm run data:export -- --force 로 새 양식을 만들 수 있음)`);
if (missingCols.length) {
  console.error(`'${MAIN_SHEET}' 시트 첫 줄에 이 머리글이 없습니다: ${missingCols.join(", ")}`);
  process.exit(1);
}

const errors = [];
const warnings = [];
const rows = [];
const seen = new Map();

for (let r = 2; r <= ws.rowCount; r++) {
  const row = ws.getRow(r);
  const raw = Object.fromEntries(COLUMNS.map((c) => [c.key, colOf[c.key] ? cellText(row.getCell(colOf[c.key]).value).trim() : ""]));
  if (COLUMNS.every((c) => !raw[c.key])) continue; // 빈 줄
  const err = (col, msg) => errors.push(`${r}번째 줄 '${COLUMNS.find((c) => c.key === col).header}': ${msg}`);
  const a = {};

  for (const c of COLUMNS) {
    const v = raw[c.key];
    if (!v) {
      if (c.required || c.type === "id") err(c.key, "비어 있습니다.");
      continue;
    }
    switch (c.type) {
      case "id":
        if (!/^[a-z0-9-]+$/i.test(v)) err(c.key, `영문·숫자로 넣어 주세요 (지금 값: ${v})`);
        else if (seen.has(v)) err(c.key, `${seen.get(v)}번째 줄과 겹칩니다 (${v})`);
        else seen.set(v, r);
        a.id = v;
        break;
      case "category":
        if (!categoryId.has(v)) err(c.key, `'분류' 시트에 없는 이름입니다 (${v})`);
        else a.category = categoryId.get(v);
        break;
      case "rating": {
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 5) err(c.key, `1~5 사이 정수를 넣어 주세요 (지금 값: ${v})`);
        else a.rating = n;
        break;
      }
      case "number": {
        const n = Number(v.replace(/,/g, ""));
        if (!Number.isFinite(n)) err(c.key, `숫자가 아닙니다 (${v})`);
        else a[c.key] = c.key === "x" || c.key === "y" ? Math.round(n * 10) / 10 : n;
        break;
      }
      case "image":
        if (/^https?:\/\//.test(v)) a.image = v;
        else {
          const file = v.replace(/^\/?(public\/)?(images\/)?/, "");
          a.image = `/images/${file}`;
          // 앱용 주소로 인코딩된 경로(예: %EC%9A%A9...)가 들어올 수 있어 디스크 확인은 원래 글자로 되돌려서 함
          let onDisk = file;
          try { onDisk = decodeURIComponent(file); } catch { /* 이름에 % 가 그대로 들어간 파일 */ }
          const exists = [file, onDisk].some((f) => fs.existsSync(path.join(ROOT, "public/images", f)));
          if (!exists) warnings.push(`${r}번째 줄 '사진': public/images/${onDisk} 파일이 없습니다.`);
        }
        break;
      case "flag":
        if (/^(y|yes|o|예|true|1)$/i.test(v)) a[c.key] = true;
        else if (!/^(n|no|x|아니오|false|0)$/i.test(v)) err(c.key, `Y 또는 빈칸으로 두세요 (${v})`);
        break;
      default:
        a[c.key] = v;
    }
  }
  // 사진 칸이 비어 있으면 명소 이름으로 된 사진 파일을 찾음
  if (!a.image && a.name) {
    const base = photoBase(a.name);
    const ext = PHOTO_EXTS.find((e) => fs.existsSync(path.join(PHOTO_DIR, base + e)));
    if (ext) a.image = `${PHOTO_URL}/${encodeURIComponent(base + ext)}`;
  }
  if (a.x != null && (a.x < 0 || a.x > 1600)) err("x", `0~1600 사이여야 합니다 (${a.x})`);
  if (a.y != null && (a.y < 0 || a.y > 1446)) err("y", `0~1446 사이여야 합니다 (${a.y})`);
  if ((a.lat == null) !== (a.lng == null)) err(a.lat == null ? "lat" : "lng", "위도와 경도는 함께 넣거나 함께 비워 주세요.");
  if (a.lat != null && (a.lat < 34.8 || a.lat > 35.6)) warnings.push(`${r}번째 줄 '위도': 부산 범위를 벗어났습니다 (${a.lat})`);
  if (a.lng != null && (a.lng < 128.6 || a.lng > 129.5)) warnings.push(`${r}번째 줄 '경도': 부산 범위를 벗어났습니다 (${a.lng})`);
  rows.push(a);
}

// 외국어 시트: 빠진 곳·옛 한국어를 번역한 곳이 있으면 멈춤 (한국어와 4개 언어를 늘 함께 고치도록)
const langTexts = LANG_SHEETS.map(({ lang, sheet }) => {
  const ls = wb.getWorksheet(sheet);
  const texts = {};
  if (!ls) {
    errors.push(`'${sheet}' 시트가 없습니다.`);
    return { lang, texts };
  }
  const at = {};
  ls.getRow(1).eachCell((cell, n) => {
    const c = LANG_COLUMNS.find((c) => c.header === cellText(cell.value).trim());
    if (c) at[c.key] = n;
  });
  const lost = LANG_COLUMNS.filter((c) => !at[c.key]).map((c) => c.header);
  if (lost.length) {
    errors.push(`'${sheet}' 시트 첫 줄에 이 머리글이 없습니다: ${lost.join(", ")}`);
    return { lang, texts };
  }
  const found = new Map();
  for (let r = 2; r <= ls.rowCount; r++) {
    const t = Object.fromEntries(LANG_COLUMNS.map((c) => [c.key, cellText(ls.getRow(r).getCell(at[c.key]).value).trim()]));
    if (!t.id) continue;
    if (found.has(t.id)) errors.push(`'${sheet}' 시트 ${r}번째 줄: ID 가 겹칩니다 (${t.id})`);
    found.set(t.id, t);
  }
  for (const a of rows) {
    const t = found.get(a.id);
    const who = `'${sheet}' 시트 ${a.id} ${a.name}`;
    if (!t) {
      errors.push(`${who}: 번역이 없습니다.`);
      continue;
    }
    for (const [key, ko, label] of [["name", "koName", "이름"], ["address", "koAddress", "주소"], ["description", "koDescription", "특징"]]) {
      if (!!a[key] !== !!t[key]) errors.push(`${who}: ${label} ${a[key] ? "번역이 비어 있습니다." : "번역만 있고 한국어가 없습니다."}`);
      else if ((a[key] ?? "") !== t[ko]) errors.push(`${who}: 한국어 ${label}이(가) 바뀌었습니다. 번역을 고치고 '번역 기준 ${label}' 칸에 지금 한국어를 넣으세요.`);
    }
    texts[a.id] = { name: t.name, ...(t.address && { address: t.address }), ...(t.description && { description: t.description }) };
  }
  for (const id of found.keys()) if (!seen.has(id)) warnings.push(`'${sheet}' 시트 ${id}: '${MAIN_SHEET}' 시트에 없는 ID 입니다.`);
  return { lang, texts };
});

for (const w of warnings) console.warn(`주의: ${w}`);
if (errors.length) {
  console.error(`\n${rel(XLSX_PATH)} 에 고칠 곳이 ${errors.length}개 있어 앱 데이터를 바꾸지 않았습니다.`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

// 한 줄에 한 곳씩 (위치 검증 스크립트가 이 형식을 읽음: id, name 이 맨 앞, x, y, approximate 가 맨 뒤)
const ORDER = ["id", "name", "category", "featured", "phone", "grid", "address", "description", "rating", "image", "imageCredit", "lat", "lng", "x", "y"];
const line = (a) => {
  const parts = ORDER.filter((k) => a[k] != null || k === "phone" || k === "grid").map((k) => `${k}: ${JSON.stringify(a[k] ?? null)}`);
  if (a.approximate) parts.push("approximate: true");
  return `  {${parts.join(", ")}},`;
};
const out = `import type { Attraction } from "@/types/attraction";

// ⚠ 자동 생성 파일입니다. 직접 고치지 말고 data/attractions.xlsx 를 고친 뒤 npm run data:import 를 실행하세요.
// 2025 부산관광지도 색인 목록. 지도 좌표(x, y)는 원본 지도의 아이콘 위치 기준입니다.
export const ATTRACTIONS: Attraction[] = [
${rows.map(line).join("\n")}
];
`;

const prev = fs.existsSync(OUT_TS) ? fs.readFileSync(OUT_TS, "utf8") : "";
if (prev === out) {
  console.log(`엑셀 명소 ${rows.length}곳 — 앱 데이터와 같아 바꿀 것이 없습니다.`);
} else {
  fs.writeFileSync(OUT_TS, out);
  const filled = (k) => rows.filter((a) => a[k] != null).length;
  console.log(
    `엑셀 명소 ${rows.length}곳을 ${rel(OUT_TS)} 에 반영했습니다. ` +
      `(주소 ${filled("address")} · 특징 ${filled("description")} · 추천도 ${filled("rating")} · 사진 ${filled("image")})`,
  );
}

for (const { lang, texts } of langTexts) {
  const file = langOut(lang);
  const body = `import type { AttractionText } from "@/i18n/localizer";

// ⚠ 자동 생성 파일입니다. 직접 고치지 말고 data/attractions.xlsx 의 언어 시트를 고친 뒤 npm run data:import 를 실행하세요.
export const TEXTS: Record<string, AttractionText> = {
${Object.entries(texts).map(([id, t]) => `  ${id}: ${JSON.stringify(t)},`).join("\n")}
};
`;
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === body) continue;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  console.log(`${lang} 번역 ${Object.keys(texts).length}곳을 ${rel(file)} 에 반영했습니다.`);
}
