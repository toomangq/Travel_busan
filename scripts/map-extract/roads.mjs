// 원본 PDF 1페이지의 도로(벡터 선)를 뽑아 src/data/busanRoads.ts 로 저장합니다.
// 실행(pdfjs-dist, sharp 가 설치된 폴더에서): node roads.mjs <2025_BUSANMAP.pdf> <프로젝트 폴더>
//
// - 일반 도로: 회색(#9b9c9f, 굵기 0.35pt) 선 = 도로 중심선
// - 큰 도로: 주황(#ff9358 1.15pt, #ffba75 2.3pt) 가운데 선 = 고속도로·간선도로 (얇은 0.35pt 주황은 양쪽 테두리라 제외)
// - 흰 선은 글자 테두리와 섞여 있어 쓰지 않음
// - 지도 육지(LAND_PATH) 위에 있는 부분만 남김. 따로 그리는 강줄기(busanRivers.ts)도 물로 봄
// - 강(수영강·온천천)을 따라 달리는 도로는 강변으로 밀어내고, 짧게 건너는 곳은 다리로 그림 (큰 도로: ROAD_BRIDGE_PATH, 일반 도로: ROAD_MINOR_BRIDGE_PATH)
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [, , PDF, PROJECT] = process.argv;
const OFF_X = 290;
const OFF_Y = 28;
const W = 1600;
const H = 1446;

const TIERS = {
  minor: (s, w) => s === "#9b9c9f" && Math.abs(w - 0.35) < 0.02,
  major: (s, w) => (s === "#ff9358" && Math.abs(w - 1.15) < 0.02) || (s === "#ffba75" && Math.abs(w - 2.3) < 0.05),
};

// ── 1) PDF 선 추출 ─────────────────────────────────────
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(PDF)) }).promise;
const page = await doc.getPage(1);
const PH = page.view[3];
const ol = await page.getOperatorList();
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const STROKES = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
let st = { ctm: [1, 0, 0, 1, 0, 0], stroke: "#000000", lw: 1 };
const stack = [];
const lines = { minor: [], major: [] };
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
  else if (f === OPS.setLineWidth) st.lw = a[0];
  else if (f === OPS.setGState) for (const [k, v] of a[0]) k === "LW" && (st.lw = v);
  else if (f === OPS.constructPath && STROKES.has(a[0]) && a[1][0]) {
    const m = st.ctm;
    const w = st.lw * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const tier = Object.keys(TIERS).find((t) => TIERS[t](st.stroke, w));
    if (!tier) continue;
    const d = a[1][0];
    const P = (x, y) => [m[0] * x + m[2] * y + m[4] - OFF_X, PH - (m[1] * x + m[3] * y + m[5]) - OFF_Y];
    let cur = null;
    for (let k = 0; k < d.length; ) {
      const c = d[k++];
      if (c === 0) {
        cur = [P(d[k], d[k + 1])];
        lines[tier].push(cur);
        k += 2;
      } else if (c === 1) {
        cur.push(P(d[k], d[k + 1]));
        k += 2;
      } else if (c === 2) {
        const p0 = cur.at(-1);
        const p1 = P(d[k], d[k + 1]);
        const p2 = P(d[k + 2], d[k + 3]);
        const p3 = P(d[k + 4], d[k + 5]);
        for (let t = 1 / 6; t <= 1.0001; t += 1 / 6) {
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
  }
}

// ── 2) 육지 위만 남기기 ────────────────────────────────
const { LAND_PATH } = await import(pathToFileURL(path.join(PROJECT, "src/data/busanMapPaths.ts")).href);
const S = 2;
// 따로 그리는 강줄기(수영강·온천천, src/data/busanRivers.ts)도 물로 침 (강 테두리 포함)
const { RIVERS, riverPath, sampleRiver } = await import(pathToFileURL(path.join(PROJECT, "src/data/busanRivers.ts")).href);
const RIVER_EDGE = 2; // 지도에서 강 테두리 굵기(지도 단위, 축소 상태 기준)
const riverStrokes = RIVERS.map(
  (r) => `<path d="${riverPath(r.points)}" fill="none" stroke="#000" stroke-width="${r.width + 2 * RIVER_EDGE}" stroke-linecap="round" stroke-linejoin="round"/>`,
).join("");
const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * S}" height="${H * S}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#000"/><path d="${LAND_PATH}" fill="#fff" fill-rule="evenodd"/>${riverStrokes}</svg>`;

// 강 중심선 (거리·방향 계산용)
const RIVER_LINES = RIVERS.map((r) => ({ width: r.width, pts: sampleRiver(r.points, 12) }));
/** 점에서 가장 가까운 강: 거리 d, 강의 어느 쪽인지 side(±1), 강 위 가장 가까운 점 q, 강 바깥쪽 방향 n */
function nearestRiver([x, y]) {
  let best = null;
  for (const rv of RIVER_LINES)
    for (let i = 1; i < rv.pts.length; i++) {
      const a = rv.pts[i - 1];
      const b = rv.pts[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const L2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
      const q = [a[0] + t * dx, a[1] + t * dy];
      const d = Math.hypot(x - q[0], y - q[1]);
      if (!best || d < best.d) {
        const L = Math.sqrt(L2);
        const side = dx * (y - a[1]) - dy * (x - a[0]) >= 0 ? 1 : -1;
        best = { d, side, q, n: [(-dy / L) * side, (dx / L) * side], width: rv.width };
      }
    }
  return best;
}
const overRiver = (p) => {
  const r = nearestRiver(p);
  return r.d < r.width / 2 + RIVER_EDGE + 1;
};
const { data: mask } = await sharp(Buffer.from(maskSvg)).greyscale().blur(1.5).raw().toBuffer({ resolveWithObject: true });
const onLand = ([x, y]) => {
  const px = Math.round(x * S);
  const py = Math.round(y * S);
  return px >= 0 && py >= 0 && px < W * S && py < H * S && mask[py * W * S + px] > 60;
};

// ── 3) 단순화 (Douglas-Peucker) ────────────────────────
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const L = Math.hypot(bx - ax, by - ay) || 1e-9;
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (d > best) [best, bi] = [d, i];
    }
    if (best > tol) {
      keep[bi] = 1;
      st.push([a, bi], [bi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
const length = (pts) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** 상대 좌표 path 문자열 (용량 절약) */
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

// ── 4) 큰 도로가 강을 건너는 곳은 다리로 이어 그림 ─────
// 양쪽이 육지이고 물 위 구간이 짧은 곳(낙동강·서낙동강 쪽)만. 바다 위 큰 다리(광안대교 등)는 따로 그림.
const MAX_BRIDGE = 90; // 지도 단위
const BRIDGE_MAX_X = 760; // 낙동강 일대 (이보다 동쪽은 바다 다리)
const MAX_RIVER_BRIDGE = 30; // 일반 도로가 수영강·온천천을 건너는 다리 최대 길이
function densify(line) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const q = line[i - 1];
    const p = line[i];
    const n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.5));
    for (let s = 1; s <= n; s++) out.push([q[0] + ((p[0] - q[0]) * s) / n, q[1] + ((p[1] - q[1]) * s) / n]);
  }
  return out;
}
function bridgeRivers(line, bridges, riverOnly = false) {
  const pts = densify(line);
  const land = pts.map(onLand);
  const runs = [];
  let start = 0;
  for (let i = 1; i <= pts.length; i++) {
    if (i === pts.length || land[i] !== land[start]) {
      runs.push({ land: land[start], from: start, to: i - 1 });
      start = i;
    }
  }
  for (let r = 1; r < runs.length - 1; r++) {
    const run = runs[r];
    if (run.land) continue;
    const seg = pts.slice(Math.max(0, run.from - 1), run.to + 2);
    const mid = pts[(run.from + run.to) >> 1];
    const isRiver = overRiver(mid);
    const maxLen = riverOnly ? MAX_RIVER_BRIDGE : MAX_BRIDGE;
    if (length(seg) <= maxLen && (isRiver || (!riverOnly && Math.max(...seg.map((p) => p[0])) <= BRIDGE_MAX_X))) {
      run.land = true;
      bridges.push(pts.slice(Math.max(0, run.from - 3), Math.min(pts.length, run.to + 4)));
    }
  }
  const result = [];
  let cur = [];
  for (const run of runs) {
    if (run.land) cur.push(...pts.slice(run.from, run.to + 1));
    else {
      if (cur.length > 1) result.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) result.push(cur);
  return result;
}

// ── 5) 강을 따라 달리는 큰 도로는 강물 위에 겹치지 않게 강변으로 옮김 ──
// 원본의 강 그림과 따로 그린 강줄기가 조금 달라 도로가 강 위로 지나가게 됨 → 강에 가까운 구간을 같은 쪽 강변으로 밀어냄.
// 강을 건너는 짧은 구간(양 끝이 서로 다른 쪽)은 다리로 남김
const RIVER_CLEAR = { major: 4.5, minor: 4 }; // 강 중심선에서 (강 폭/2 + 이 값)만큼 떨어지게 (지도 단위)
const CROSS_MAX = 40; // 이보다 짧게 강을 건너면 다리
function pushFromRivers(line, clear, log) {
  // 강에서 먼 선은 그대로
  if (!line.some((p) => nearestRiver(p).d < 60)) return line;
  const pts = densify(line).map((p) => [...p]);
  const info = pts.map(nearestRiver);
  const near = info.map((r) => r.d < r.width / 2 + clear);
  const moved = new Uint8Array(pts.length);
  for (let i = 0; i < pts.length; ) {
    if (!near[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < pts.length && near[j + 1]) j++;
    const sb = i > 0 ? info[i - 1].side : null;
    const sa = j + 1 < pts.length ? info[j + 1].side : null;
    const len = (j - i) * 1.5;
    const crossing = sb !== null && sa !== null && sb !== sa && len <= CROSS_MAX;
    log?.push({ from: pts[i].map(Math.round), to: pts[j].map(Math.round), len: Math.round(len), sb, sa, crossing });
    if (!crossing) {
      // 같은 쪽으로 나가는 구간: 그쪽 강변으로. 들어온 쪽과 나간 쪽이 다르면 가운데에서 갈라 각자 쪽으로
      for (let k = i; k <= j; k++) {
        const side = sb !== null && sa !== null && sb !== sa ? (k - i < (j - i) / 2 ? sb : sa) : (sb ?? sa ?? info[k].side);
        const r = info[k];
        const sgn = side === r.side ? 1 : -1;
        const dist = r.width / 2 + clear;
        pts[k] = [r.q[0] + r.n[0] * sgn * dist, r.q[1] + r.n[1] * sgn * dist];
        moved[k] = 1;
      }
    }
    i = j + 1;
  }
  // 옮긴 곳 앞뒤를 부드럽게
  const touch = new Uint8Array(pts.length);
  for (let k = 0; k < pts.length; k++) if (moved[k]) for (let m = Math.max(0, k - 5); m <= Math.min(pts.length - 1, k + 5); m++) touch[m] = 1;
  for (let it = 0; it < 4; it++) {
    const prev = pts.map((p) => [...p]);
    for (let k = 1; k < pts.length - 1; k++)
      if (touch[k]) pts[k] = [(prev[k - 1][0] + 2 * prev[k][0] + prev[k + 1][0]) / 4, (prev[k - 1][1] + 2 * prev[k][1] + prev[k + 1][1]) / 4];
  }
  return pts;
}

const out = {};
const bridges = [];
const minorBridges = [];
const pushLog = [];
for (const tier of Object.keys(lines)) {
  const polys = lines[tier]
    .flatMap((l) =>
      tier === "major"
        ? bridgeRivers(pushFromRivers(l, RIVER_CLEAR.major, pushLog), bridges)
        : bridgeRivers(pushFromRivers(l, RIVER_CLEAR.minor), minorBridges, true),
    )
    .map((p) => simplify(p, 0.35))
    .filter((p) => length(p) > 3);
  out[tier] = toPath(polys);
  console.log(`${tier}: 원본 ${lines[tier].length}개 → ${polys.length}개 선, ${(out[tier].length / 1024).toFixed(0)}KB`);
}
out.bridges = toPath(bridges.map((p) => simplify(p, 0.35)));
out.minorBridges = toPath(minorBridges.map((p) => simplify(p, 0.35)));
console.log(`강변으로 옮긴 큰 도로 구간: ${pushLog.filter((r) => !r.crossing).length}곳, 강을 건너는 구간: ${pushLog.filter((r) => r.crossing).length}곳`);
for (const r of pushLog) console.log("  ", r.crossing ? "건넘" : "옮김", r.from, "→", r.to, `${r.len} (${r.sb}/${r.sa})`);
console.log(`작은 도로가 강을 건너는 다리: ${minorBridges.length}곳`);
console.log(`강 위 다리: ${bridges.length}곳`);

const ts = `// 원본 관광지도(PDF 1페이지)의 도로 선. scripts/map-extract/roads.mjs 로 생성 — 직접 고치지 마세요.
// 좌표계는 지도와 같음 (viewBox 0 0 1600 1446). 육지 위 부분만 남김 (큰 도로가 강을 건너는 곳은 이어 그림).

/** 일반 도로 (원본의 회색 도로 중심선) */
export const ROAD_MINOR_PATH = "${out.minor}";

/** 큰 도로 (원본의 주황색 고속도로·간선도로) */
export const ROAD_MAJOR_PATH = "${out.major}";

/** 큰 도로가 강(낙동강·수영강·온천천)을 건너는 다리 구간 (다리 바탕을 그릴 때 사용) */
export const ROAD_BRIDGE_PATH = "${out.bridges}";

/** 일반 도로가 수영강·온천천을 건너는 작은 다리 */
export const ROAD_MINOR_BRIDGE_PATH = "${out.minorBridges}";
`;
fs.writeFileSync(path.join(PROJECT, "src/data/busanRoads.ts"), ts);
console.log("wrote src/data/busanRoads.ts");
