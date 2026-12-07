// 원본 PDF 1페이지의 도시철도 노선(벡터 선)과 역 번호를 뽑아 src/data/busanSubway.ts 로 저장합니다.
// 실행(pdfjs-dist 가 설치된 폴더에서): node subway.mjs <2025_BUSANMAP.pdf> <프로젝트 폴더>
//
// - 노선: 굵기 1.15pt 의 노선 색 선 (1호선 #ff6a20, 2호선 #51bc4a, 3호선 #ca9427, 4호선 #6494c8,
//         동해선 #0065b7, 부산김해경전철 #7f61b2)
// - 역: 노선 색 테두리의 작은 원 + 그 안의 역 번호 글자(글꼴 g_d0_f8)
// - 환승역: 빨강·노랑·파랑 태극 기호(#fd3f27 등)라 번호가 없음 → 아래 TRANSFERS 표(원본 오른쪽 아래 노선도 기준)로 채움
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const [, , PDF, PROJECT] = process.argv;
const OFF_X = 290;
const OFF_Y = 28;
const W = 1600;
const H = 1446;

const LINES = [
  { id: "1", name: "1호선", pdf: "#ff6a20" },
  { id: "2", name: "2호선", pdf: "#51bc4a" },
  { id: "3", name: "3호선", pdf: "#ca9427" },
  { id: "4", name: "4호선", pdf: "#6494c8" },
  { id: "donghae", name: "동해선", pdf: "#0065b7" },
  { id: "bgl", name: "부산김해경전철", pdf: "#7f61b2" },
];
const LINE_BY_PDF = Object.fromEntries(LINES.map((l) => [l.pdf, l]));
// 역 원 색: 대부분 노선 색으로 채운 원, 동해선은 흰 원+노선 색 테두리, 경전철은 조금 다른 보라
const RING_BY_FILL = { ...LINE_BY_PDF, "#7b5db0": LINE_BY_PDF["#7f61b2"] };

// 환승역 (지도 좌표 근처의 태극 기호 → 노선별 역 번호). 원본 오른쪽 아래 노선도의 번호 순서로 채움
const TRANSFERS = [
  { name: "서면", near: [772, 827], nums: { 1: "119", 2: "219" } },
  { name: "연산", near: [860, 691], nums: { 1: "123", 3: "305" } },
  { name: "교대", near: [853, 652], nums: { 1: "124", donghae: "K113" } },
  { name: "동래", near: [848, 606], nums: { 1: "125", 4: "402" } },
  { name: "거제", near: [828, 678], nums: { 3: "306", donghae: "K112" } },
  { name: "미남", near: [809, 594], nums: { 3: "309", 4: "401" } },
  { name: "덕천", near: [562, 576], nums: { 2: "233", 3: "313" } },
  { name: "수영", near: [991, 780], nums: { 2: "208", 3: "301" } },
  { name: "벡스코", near: [1076, 764], nums: { 2: "205", donghae: "K119" } },
  { name: "사상", near: [480, 805], nums: { 2: "227", bgl: "101" } },
  { name: "대저", near: [388, 561], nums: { 3: "317", bgl: "107" } },
];

// 역 이름 (원본 오른쪽 아래 노선도 기준, 노선별 첫 번호부터 차례대로). 노선도 글자에 있는지 아래에서 확인함
const NAMES = {
  1: { from: 95, names: "다대포해수욕장 다대포항 낫개 신장림 장림 동매 신평 하단 당리 사하 괴정 대티 서대신 동대신 토성 자갈치 남포 중앙 부산역 초량 부산진 좌천 범일 범내골 서면 부전 양정 시청 연산 교대 동래 명륜 온천장 부산대 장전 구서 두실 남산 범어사 노포" },
  2: { from: 201, names: "장산 중동 해운대 동백 벡스코 센텀시티 민락 수영 광안 금련산 남천 경성대·부경대 대연 못골 지게골 문현 국제금융센터·부산은행 전포 서면 부암 가야 동의대 개금 냉정 주례 감전 사상 덕포 모덕 모라 구남 구명 덕천 수정 화명 율리 동원 금곡 호포 증산 부산대양산캠퍼스 남양산 양산" },
  3: { from: 301, names: "수영 망미 배산 물만골 연산 거제 종합운동장 사직 미남 만덕 남산정 숙등 덕천 구포 강서구청 체육공원 대저" },
  4: { from: 401, names: "미남 동래 수안 낙민 충렬사 명장 서동 금사 반여농산물시장 석대 영산대 윗반송 고촌 안평" },
  donghae: { from: 110, names: "부전 거제해맞이 거제 교대 동래 안락 원동 재송 센텀 벡스코 신해운대 송정 오시리아 기장 일광 좌천 월내 서생 남창" },
  bgl: { from: 101, names: "사상 괘법르네시떼 서부산유통지구 공항 덕두 등구 대저 평강 대사 불암 지내 김해대학 인제대 김해시청 부원 봉황 수로왕릉 박물관 연지공원 장신대 가야대" },
};
const nameOf = (line, num) => NAMES[line].names.split(" ")[parseInt(num.replace(/^K/, ""), 10) - NAMES[line].from];

// 원본 글자 오류 바로잡기: 경전철 109(대사) 다음 역(불암)도 109로 인쇄돼 있음 → 110
const LABEL_FIX = [{ near: [256, 515], label: "110" }];

// ── 1) PDF 벡터: 노선 선, 역 원, 환승 기호 ──────────────
// 한글 글자(노선도의 역 이름)를 읽으려면 cMap 이 필요함
const PDFJS_DIR = path.dirname(createRequire(path.resolve("package.json")).resolve("pdfjs-dist/package.json")).replaceAll("\\", "/");
const doc = await getDocument({
  data: new Uint8Array(fs.readFileSync(PDF)),
  cMapUrl: `${PDFJS_DIR}/cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS_DIR}/standard_fonts/`,
}).promise;
const page = await doc.getPage(1);
const PH = page.view[3];
const ol = await page.getOperatorList();
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const STROKES = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
const FILLS = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
let st = { ctm: [1, 0, 0, 1, 0, 0], stroke: "#000000", fill: "#000000", lw: 1 };
const stack = [];
const polylines = Object.fromEntries(LINES.map((l) => [l.id, []]));
const rings = []; // 역 원 {x, y, line}
const taeguk = []; // 환승 기호 중심

function toPolys(d, m) {
  const P = (x, y) => [m[0] * x + m[2] * y + m[4] - OFF_X, PH - (m[1] * x + m[3] * y + m[5]) - OFF_Y];
  const polys = [];
  let cur = null;
  for (let k = 0; k < d.length; ) {
    const c = d[k++];
    if (c === 0) {
      cur = [P(d[k], d[k + 1])];
      polys.push(cur);
      k += 2;
    } else if (c === 1) {
      cur.push(P(d[k], d[k + 1]));
      k += 2;
    } else if (c === 2) {
      const p0 = cur.at(-1);
      const p1 = P(d[k], d[k + 1]);
      const p2 = P(d[k + 2], d[k + 3]);
      const p3 = P(d[k + 4], d[k + 5]);
      for (let t = 1 / 8; t <= 1.0001; t += 1 / 8) {
        const u = 1 - t;
        cur.push([0, 1].map((j) => u * u * u * p0[j] + 3 * u * u * t * p1[j] + 3 * u * t * t * p2[j] + t * t * t * p3[j]));
      }
      k += 6;
    } else if (c === 3) {
      cur.push(P(d[k + 2], d[k + 3]));
      k += 4;
    } else if (c === 4) cur?.push(cur[0]);
    else break;
  }
  return polys;
}
const bbox = (polys) => {
  const p = polys.flat();
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

for (let i = 0; i < ol.fnArray.length; i++) {
  const f = ol.fnArray[i];
  const a = ol.argsArray[i];
  if (f === OPS.save) stack.push({ ...st });
  else if (f === OPS.restore) st = stack.pop() ?? st;
  else if (f === OPS.transform) st.ctm = mul(st.ctm, a);
  else if (f === OPS.paintFormXObjectBegin) {
    stack.push({ ...st });
    if (a[0]) st.ctm = mul(st.ctm, a[0]);
  } else if (f === OPS.paintFormXObjectEnd) st = stack.pop() ?? st;
  else if (f === OPS.setStrokeRGBColor) st.stroke = a[0];
  else if (f === OPS.setFillRGBColor) st.fill = a[0];
  else if (f === OPS.setLineWidth) st.lw = a[0];
  else if (f === OPS.setGState) for (const [k, v] of a[0]) k === "LW" && (st.lw = v);
  else if (f === OPS.constructPath && a[1][0]) {
    const m = st.ctm;
    const w = st.lw * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    if (STROKES.has(a[0]) && LINE_BY_PDF[st.stroke] && Math.abs(w - 1.15) < 0.03) {
      polylines[LINE_BY_PDF[st.stroke].id].push(...toPolys(a[1][0], m));
    }
    const ringLine = FILLS.has(a[0])
      ? (RING_BY_FILL[st.fill] ?? (STROKES.has(a[0]) && st.fill === "#ffffff" ? LINE_BY_PDF[st.stroke] : null))
      : null;
    if (ringLine || (FILLS.has(a[0]) && st.fill === "#fd3f27")) {
      const [x0, y0, x1, y1] = bbox(toPolys(a[1][0], m));
      const s = x1 - x0;
      if (s > 5 && s < 14 && Math.abs(y1 - y0 - s) < 2) {
        const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
        if (!ringLine) taeguk.push(c);
        else rings.push({ ...c, line: ringLine.id });
      }
    }
  }
}

// ── 2) 역 번호 글자 → 가장 가까운 역 원 ─────────────────
const tc = await page.getTextContent();
const inMap = (x, y) => x >= -5 && y >= -5 && x <= W + 5 && y <= H + 5;
const stations = [];
const used = new Set();
for (const it of tc.items) {
  if (it.fontName !== "g_d0_f8" || !/^K?\d{2,3}$/.test(it.str.trim())) continue;
  const [, , c, d, e, f] = it.transform;
  const h = Math.hypot(c, d);
  const tx = e + it.width / 2 - OFF_X;
  const ty = PH - f - h * 0.35 - OFF_Y;
  if (!inMap(tx, ty)) continue;
  let best = null;
  for (const [k, r] of rings.entries()) {
    const dd = Math.hypot(r.x - tx, r.y - ty);
    if (dd < 6 && (!best || dd < best.d)) best = { k, r, d: dd };
  }
  if (!best) {
    console.warn("역 원을 못 찾음:", it.str, tx.toFixed(0), ty.toFixed(0));
    continue;
  }
  used.add(best.k);
  const fix = LABEL_FIX.find((x) => Math.hypot(x.near[0] - best.r.x, x.near[1] - best.r.y) < 4);
  const num = fix?.label ?? it.str.trim().padStart(3, "0");
  stations.push({ x: best.r.x, y: best.r.y, label: num, lines: [best.r.line], name: nameOf(best.r.line, num) });
}

// ── 3) 환승역 ───────────────────────────────────────────
for (const t of TRANSFERS) {
  const hit = taeguk.find((c) => Math.hypot(c.x - t.near[0], c.y - t.near[1]) < 4);
  if (!hit) throw new Error(`환승 기호를 못 찾음: ${t.name}`);
  const lines = LINES.filter((l) => t.nums[l.id]).map((l) => l.id);
  for (const id of lines) if (nameOf(id, t.nums[id]) !== t.name) throw new Error(`환승역 이름이 다름: ${t.name} ${id} ${t.nums[id]} → ${nameOf(id, t.nums[id])}`);
  stations.push({ x: hit.x, y: hit.y, label: lines.map((id) => t.nums[id]).join("·"), lines, transfer: true, name: t.name });
}
const extraTaeguk = taeguk.filter((c) => inMap(c.x, c.y) && !TRANSFERS.some((t) => Math.hypot(c.x - t.near[0], c.y - t.near[1]) < 4));
if (extraTaeguk.length) console.warn("표에 없는 환승 기호:", extraTaeguk.map((c) => `${c.x.toFixed(0)},${c.y.toFixed(0)}`).join(" "));

// 역 이름이 노선도 글자에 있는지 확인 (노선도의 글자는 줄바꿈·띄어쓰기로 나뉘어 있어 이어 붙여 비교)
{
  const strip = (x) => x.replace(/[\s·,역]/g, "");
  const legend = strip(tc.items.filter((it) => it.transform[4] > 1590 && PH - it.transform[5] > 1080).map((it) => it.str).join(""));
  for (const s of stations) {
    if (!s.name) throw new Error(`역 이름 없음: ${s.label}`);
    if (!legend.includes(strip(s.name))) console.warn("노선도에서 못 찾은 역 이름:", s.label, s.name);
  }
}

// ── 4) 선 정리: 지도 테두리 안만, 단순화 ─────────────────
function clipRect(poly) {
  const out = [];
  let run = [];
  for (const p of poly) {
    if (inMap(p[0], p[1])) run.push(p);
    else {
      if (run.length) run.push(p); // 테두리 밖으로 한 점 더 (끊김 방지)
      if (run.length > 1) out.push(run);
      run = [];
    }
    if (!run.length && inMap(p[0], p[1])) run.push(p);
  }
  if (run.length > 1) out.push(run);
  return out;
}
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stk = [[0, pts.length - 1]];
  while (stk.length) {
    const [a, b] = stk.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const L = Math.hypot(bx - ax, by - ay) || 1e-9;
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const dd = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (dd > best) [best, bi] = [dd, i];
    }
    if (best > tol) {
      keep[bi] = 1;
      stk.push([a, bi], [bi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
function toPath(polys) {
  const r = (v) => Math.round(v * 10) / 10;
  let d = "";
  let cx = 0;
  let cy = 0;
  for (const poly of polys) {
    const pts = poly.map(([x, y]) => [r(x), r(y)]);
    d += `m${r(pts[0][0] - cx)} ${r(pts[0][1] - cy)}`;
    [cx, cy] = pts[0];
    let first = true;
    for (const [x, y] of pts.slice(1)) {
      const dx = r(x - cx);
      const dy = r(y - cy);
      if (!dx && !dy) continue;
      d += `${first ? "l" : " "}${dx} ${dy}`.replace(/ -/g, "-");
      first = false;
      [cx, cy] = [x, y];
    }
  }
  return d;
}

const lineOut = LINES.map((l) => {
  const polys = polylines[l.id].flatMap(clipRect).map((p) => simplify(p, 0.25));
  return { id: l.id, name: l.name, path: toPath(polys) };
});
for (const l of lineOut) {
  const n = stations.filter((s) => s.lines.includes(l.id)).length;
  console.log(`${l.name}: 선 ${(l.path.length / 1024).toFixed(1)}KB, 역 ${n}곳`);
}

const order = (s) => LINES.findIndex((l) => l.id === s.lines[0]) * 1000 + parseInt(s.label.replace(/\D/g, "").slice(0, 3), 10);
stations.sort((p, q) => order(p) - order(q));
const r1 = (v) => Math.round(v * 10) / 10;
const ts = `// 원본 관광지도(PDF 1페이지)의 도시철도 노선과 역 번호. scripts/map-extract/subway.mjs 로 생성 — 직접 고치지 마세요.
// 좌표계는 지도와 같음 (viewBox 0 0 1600 1446). 환승역 번호는 원본 오른쪽 아래 노선도 기준.

export type SubwayLineId = ${LINES.map((l) => `"${l.id}"`).join(" | ")};

export type SubwayLine = { id: SubwayLineId; name: string; path: string };

/** 역: label = 역 번호 (환승역은 노선별 번호를 · 로 이음), name = 역 이름 (노선도 기준) */
export type SubwayStation = { x: number; y: number; label: string; name: string; lines: SubwayLineId[]; transfer?: true };

export const SUBWAY_LINES: SubwayLine[] = [
${lineOut.map((l) => `  { id: "${l.id}", name: "${l.name}", path: "${l.path}" },`).join("\n")}
];

export const SUBWAY_STATIONS: SubwayStation[] = [
${stations
  .map(
    (s) =>
      `  { x: ${r1(s.x)}, y: ${r1(s.y)}, label: "${s.label}", name: "${s.name}", lines: [${s.lines.map((id) => `"${id}"`).join(", ")}]${s.transfer ? ", transfer: true" : ""} },`,
  )
  .join("\n")}
];
`;
fs.writeFileSync(path.join(PROJECT, "src/data/busanSubway.ts"), ts);
console.log(`역 ${stations.length}곳 (환승 ${TRANSFERS.length}) → src/data/busanSubway.ts`);
