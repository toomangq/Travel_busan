// 외국어 시트 쓰기 (export.mjs 와 set-translations.mjs 가 함께 씀)
import { FONT, LANG_COLUMNS } from "./schema.mjs";

/** 언어 시트를 머리글 기준으로 읽음. 사용자가 열 순서를 바꿔도 값이 밀리지 않음. 모르는 열·없는 열이 있으면 멈춤 */
export function readLangSheet(ws) {
  if (!ws) return [];
  const at = {};
  const strange = [];
  ws.getRow(1).eachCell((cell, n) => {
    const c = LANG_COLUMNS.find((c) => c.header === cell.text.trim());
    if (c && !at[c.key]) at[c.key] = n;
    else if (cell.text.trim()) strange.push(cell.text.trim());
  });
  const lost = LANG_COLUMNS.filter((c) => !at[c.key]).map((c) => c.header);
  if (lost.length || strange.length) {
    console.error(`'${ws.name}' 시트의 머리글을 확인하세요. 없는 열: ${lost.join(", ") || "-"} / 모르는 열(저장하면 사라짐): ${strange.join(", ") || "-"}`);
    process.exit(1);
  }
  const rows = [];
  ws.eachRow((row, r) => r > 1 && rows.push(Object.fromEntries(LANG_COLUMNS.map((c) => [c.key, row.getCell(at[c.key]).text]))));
  return rows;
}

export function writeLangSheet(wb, sheet, rows) {
  const old = wb.getWorksheet(sheet);
  if (old) wb.removeWorksheet(old.id);
  const ws = wb.addWorksheet(sheet, { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
  ws.columns = LANG_COLUMNS.map(({ header, key, width }) => ({ header, key, width }));
  for (const r of rows) ws.addRow(r);
  ws.eachRow((row, r) =>
    row.eachCell((cell, n) => {
      const basis = LANG_COLUMNS[n - 1].key.startsWith("ko");
      cell.font = { name: FONT, bold: r === 1, color: { argb: r === 1 ? "FFFFFFFF" : basis ? "FF888888" : "FF000000" } };
      cell.alignment = { vertical: "top", wrapText: true };
      if (r === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: basis ? "FF6B7A8F" : "FFE07A2F" } };
    }),
  );
}
