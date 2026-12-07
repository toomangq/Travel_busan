// 네이버 위·경도와 지도 좌표를 비교해 위치가 어긋난 명소를 찾고, 고칠 좌표를 제안합니다.
// 실행: node scripts/verify-locations/analyze.mjs [--source osm|naver] [--apply]
//  --apply 를 붙이면 제안 좌표를 src/data/attractions.ts 에 반영합니다.
//
// 방법
// 1) 이름이 확실히 일치하는 명소들로 위·경도 → 지도 좌표 변환(아핀)을 맞춤 (어긋난 점은 반복해서 제외)
// 2) 관광지도는 실제 지형보다 도심이 과장되어 있어 전역 변환만으로는 오차가 남음
//    → 주변의 '잘 맞는' 명소들의 오차를 거리 가중 평균해 지역 보정
// 3) 보정된 예상 위치와 현재 위치가 THRESHOLD 이상 차이 나면 '어긋남'으로 판단
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DATA = path.join(ROOT, "src/data/attractions.ts");
const SOURCE = process.argv.includes("--source") ? process.argv[process.argv.indexOf("--source") + 1] : "osm";
const RESULTS = path.join(import.meta.dirname, `${SOURCE}-results.json`);

const THRESHOLD = 28; // 지도 단위 (지도 전체 폭 1600)
// 이름 유사도 기준 (네이버는 부산 주소 보너스 +0.3 포함)
const MIN_SCORE = SOURCE === "naver" ? 1.0 : 0.85;

const src = fs.readFileSync(DATA, "utf8");
const rows = [...src.matchAll(/\{id: "(p\d+)", name: "([^"]+)".*?x: (-?[\d.]+), y: (-?[\d.]+)(, approximate: true)?\}/g)].map(
  (m) => ({ id: m[1], name: m[2], x: +m[3], y: +m[4], approximate: !!m[5] }),
);
const naver = JSON.parse(fs.readFileSync(RESULTS, "utf8"));

const LAT0 = 35.15;
const K = Math.cos((LAT0 * Math.PI) / 180);
const pts = rows
  .map((r) => ({ ...r, n: naver[r.id]?.result }))
  .filter((r) => r.n && r.n.lat > 34.8 && r.n.lat < 35.5 && r.n.lng > 128.7 && r.n.lng < 129.4)
  .map((r) => ({ ...r, gx: (r.n.lng - 129) * K * 1000, gy: (r.n.lat - 35) * 1000 }));

/** 최소제곱 아핀 변환: [x y] = A [gx gy 1] */
function fitAffine(ps) {
  const ata = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const atx = [0, 0, 0];
  const aty = [0, 0, 0];
  for (const p of ps) {
    const v = [p.gx, p.gy, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) ata[i][j] += v[i] * v[j];
      atx[i] += v[i] * p.x;
      aty[i] += v[i] * p.y;
    }
  }
  const solve = (M, b) => {
    const a = M.map((row, i) => [...row, b[i]]);
    for (let c = 0; c < 3; c++) {
      let piv = c;
      for (let r = c + 1; r < 3; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
      [a[c], a[piv]] = [a[piv], a[c]];
      for (let r = 0; r < 3; r++) {
        if (r === c) continue;
        const f = a[r][c] / a[c][c];
        for (let k = c; k < 4; k++) a[r][k] -= f * a[c][k];
      }
    }
    return a.map((row, i) => row[3] / row[i]);
  };
  const cx = solve(ata, atx);
  const cy = solve(ata, aty);
  return (p) => ({ x: cx[0] * p.gx + cx[1] * p.gy + cx[2], y: cy[0] * p.gx + cy[1] * p.gy + cy[2] });
}

// 1) 신뢰도 높은 점으로 시작해 큰 오차를 반복 제외
let inliers = pts.filter((p) => p.n.score >= MIN_SCORE && !p.approximate);
let f = fitAffine(inliers);
for (let it = 0; it < 6; it++) {
  const errs = inliers.map((p) => {
    const q = f(p);
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  const sorted = [...errs].sort((a, b) => a - b);
  const cut = Math.max(THRESHOLD, sorted[Math.floor(sorted.length * 0.5)] * 3);
  const next = inliers.filter((_, i) => errs[i] <= cut);
  if (next.length === inliers.length) break;
  inliers = next;
  f = fitAffine(inliers);
}

// 2) 지역 보정 (자기 자신은 제외한 이웃의 잔차로)
const res = inliers.map((p) => {
  const q = f(p);
  return { id: p.id, qx: q.x, qy: q.y, dx: p.x - q.x, dy: p.y - q.y };
});
function predict(p) {
  const q = f(p);
  let wx = 0;
  let wy = 0;
  let ws = 0;
  const near = res
    .filter((r) => r.id !== p.id)
    .map((r) => ({ r, d: Math.hypot(r.qx - q.x, r.qy - q.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 6);
  for (const { r, d } of near) {
    const w = 1 / (d + 15) ** 2;
    wx += w * r.dx;
    wy += w * r.dy;
    ws += w;
  }
  return { x: q.x + wx / ws, y: q.y + wy / ws };
}

// 3) 판정
const report = pts.map((p) => {
  const q = predict(p);
  const err = Math.hypot(q.x - p.x, q.y - p.y);
  return {
    id: p.id,
    name: p.name,
    source: `${p.n.title} | ${p.n.roadAddress || p.n.address}`,
    score: +p.n.score.toFixed(2),
    current: { x: p.x, y: p.y },
    predicted: { x: Math.round(q.x), y: Math.round(q.y) },
    error: Math.round(err),
    approximate: p.approximate,
    flagged: err > THRESHOLD && p.n.score >= MIN_SCORE,
    lowConfidence: p.n.score < MIN_SCORE,
  };
});
const missing = rows.filter((r) => !pts.some((p) => p.id === r.id)).map((r) => r.name);

const errsAll = report.filter((r) => !r.flagged && !r.lowConfidence).map((r) => r.error);
console.log(`변환에 쓴 명소 ${inliers.length}곳, 검증 가능 ${pts.length}곳, 검색 결과 없음 ${missing.length}곳`);
console.log(`정상 판정 평균 오차 ${(errsAll.reduce((a, b) => a + b, 0) / errsAll.length).toFixed(1)}`);
console.log("\n[어긋남 → 수정 제안]");
for (const r of report.filter((r) => r.flagged).sort((a, b) => b.error - a.error)) {
  console.log(`${r.name}: 오차 ${r.error} (${r.current.x},${r.current.y}) → (${r.predicted.x},${r.predicted.y})  [${r.source}]`);
}
console.log("\n[이름이 불확실해 판정 보류]");
for (const r of report.filter((r) => r.lowConfidence)) console.log(`${r.name} → ${r.source} (유사도 ${r.score}, 오차 ${r.error})`);
if (missing.length) console.log("\n[검색 결과 없음]", missing.join(", "));
fs.writeFileSync(path.join(import.meta.dirname, `report-${SOURCE}.json`), JSON.stringify(report, null, 1));

if (process.argv.includes("--apply")) {
  let out = src;
  for (const r of report.filter((r) => r.flagged)) {
    const re = new RegExp(`(\\{id: "${r.id}",[^}]*?x: )-?[\\d.]+(, y: )-?[\\d.]+(, approximate: true)?\\}`);
    out = out.replace(re, `$1${r.predicted.x}$2${r.predicted.y}}`);
  }
  fs.writeFileSync(DATA, out);
  console.log(`\n${report.filter((r) => r.flagged).length}곳 좌표를 반영했습니다.`);
}
