// 번역 JSON 을 엑셀의 언어 시트에 넣습니다. '번역 기준' 칸은 지금 '명소' 시트의 한국어로 채워집니다.
// 실행: node scripts/excel/set-translations.mjs <언어> <파일.json>
//   파일: { "p001": { "name": "...", "address": "...", "description": "...", "nameSource": "pdf", "note": "" }, ... }
//   적은 명소만 바뀌고, 적지 않은 칸과 명소는 그대로 둡니다. 번역을 실제로 다시 확인한 명소만 넣으세요.
import fs from "node:fs";
import ExcelJS from "exceljs";
import { COLUMNS, LANG_SHEETS, MAIN_SHEET, XLSX_PATH } from "./schema.mjs";
import { readLangSheet, writeLangSheet } from "./lang-sheets.mjs";

const [lang, file] = process.argv.slice(2);
const target = LANG_SHEETS.find((s) => s.lang === lang);
if (!target || !file) {
  console.error(`쓰는 법: node scripts/excel/set-translations.mjs <${LANG_SHEETS.map((s) => s.lang).join("|")}> <파일.json>`);
  process.exit(1);
}
const input = JSON.parse(fs.readFileSync(file, "utf8"));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX_PATH);
const main = wb.getWorksheet(MAIN_SHEET);
const head = {};
main.getRow(1).eachCell((cell, n) => {
  const c = COLUMNS.find((c) => c.header === cell.text.trim());
  if (c) head[c.key] = n;
});
const old = new Map(readLangSheet(wb.getWorksheet(target.sheet)).map((r) => [r.id, r]));
// 번역 칸 → 번역 기준 칸. 이번에 넣은 칸의 기준만 지금 한국어로 바꿈(안 고친 칸이 '번역됨'으로 보이지 않게)
const BASIS = { name: "koName", address: "koAddress", description: "koDescription" };
const incomplete = [];
const rows = [];
const known = new Set();
main.eachRow((row, r) => {
  const ko = (key) => row.getCell(head[key]).text.trim();
  const id = ko("id");
  if (r === 1 || !id) return;
  known.add(id);
  const next = input[id];
  const base = old.get(id) ?? { id };
  if (!next) return void rows.push(base);
  if (!old.has(id) && Object.keys(BASIS).some((k) => ko(k) && !next[k])) incomplete.push(id);
  const basis = Object.entries(BASIS).filter(([k]) => k in next || !ko(k)).map(([k, b]) => [b, ko(k)]);
  rows.push({ ...base, ...next, id, ...Object.fromEntries(basis) });
});
const unknown = Object.keys(input).filter((id) => !known.has(id));
if (unknown.length) {
  console.error(`'${MAIN_SHEET}' 시트에 없는 ID 입니다: ${unknown.join(", ")}`);
  process.exit(1);
}
if (incomplete.length) {
  console.error(`새 명소는 이름·주소·특징을 모두 넣어야 합니다: ${incomplete.join(", ")}`);
  process.exit(1);
}
writeLangSheet(wb, target.sheet, rows);
await wb.xlsx.writeFile(XLSX_PATH);
console.log(`${target.sheet} 시트에 ${Object.keys(input).length}곳을 넣었습니다. npm run data:import 로 앱에 반영하세요.`);
