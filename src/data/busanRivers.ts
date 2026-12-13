// 지도 위에 따로 그리는 강줄기 (육지 구멍으로 그리기엔 너무 가는 강).
// 원본 관광지도(PDF 1페이지)의 강 그림을 따라 손으로 짚은 중심선 — 좌표계는 지도와 같음 (viewBox 0 0 1600 1446).
// 강 폭(width)도 지도 단위. 바다·호수 쪽 끝은 육지 밖까지 늘려 두고, 그릴 때 육지 모양으로 잘라 이어지게 함.

export type River = { name: string; width: number; points: [number, number][] };

export const RIVERS: River[] = [
  // 수영강: 회동수원지 → 반여·재송 → 센텀 → 수영만
  {
    name: "수영강(하류)",
    width: 9,
    points: [
      [990, 640],
      [991, 654],
      [993, 668],
      [997, 684],
      [1001, 698],
      [1005, 710],
      [1009, 724],
      [1013, 736],
      [1017, 748],
      [1021, 760],
      [1026, 772],
      [1032, 782],
      [1040, 793],
      [1048, 804],
      [1056, 816],
    ],
  },
  {
    name: "수영강(상류)",
    width: 6.5,
    points: [
      [1000, 442],
      [1004, 456],
      [1014, 469],
      [1025, 476],
      [1029, 484],
      [1026, 492],
      [1017, 499],
      [1007, 507],
      [1001, 517],
      [1000, 527],
      [1002, 537],
      [1004, 547],
      [1007, 557],
      [1010, 568],
      [1012, 577],
      [1011, 588],
      [1006, 600],
      [1000, 612],
      [995, 624],
      [991, 636],
      [990, 646],
    ],
  },
  // 회동수원지 동쪽 물줄기
  {
    name: "회동수원지 물줄기",
    width: 4.5,
    points: [
      [1002, 446],
      [1012, 446],
      [1024, 446],
      [1034, 449],
    ],
  },
  // 온천천: 연제·동래 → 수영강 합류
  {
    name: "온천천",
    width: 4.5,
    points: [
      [865, 645],
      [876, 652],
      [886, 655],
      [896, 657],
      [908, 659],
      [920, 661],
      [932, 664],
      [944, 666],
      [960, 669],
      [975, 673],
      [988, 676],
      [996, 682],
    ],
  },
];

/** 점들을 부드러운 곡선(Catmull-Rom → 베지어)으로 잇는 path */
export function riverPath(points: [number, number][]) {
  const p = points;
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/** riverPath 와 같은 곡선을 점으로 촘촘히 뽑음 (도로 생성 스크립트에서 강과의 거리 계산에 씀) */
export function sampleRiver(points: [number, number][], perSegment = 10): [number, number][] {
  const p = points;
  const out: [number, number][] = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 1; k <= perSegment; k++) {
      const t = k / perSegment;
      const u = 1 - t;
      out.push([0, 1].map((j) => u * u * u * p1[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t * t * t * p2[j]) as [number, number]);
    }
  }
  return out;
}

/**
 * 강이 바다·호수와 만나는 곳 (강줄기 중심선이 해안선과 만나는 점, r = 지울 범위).
 * 이 둘레의 해안선 물결·테두리를 흐리게 지워 강과 바다(호수)가 경계 없이 이어지게 함.
 * 강 좌표를 바꾸면 다시 구할 것: 중심선을 따라가며 LAND_PATH 안/밖이 바뀌는 점.
 */
export const RIVER_MOUTHS: { name: string; x: number; y: number; r: number }[] = [
  { name: "수영강 하구(수영만)", x: 1050.7, y: 807.9, r: 11 },
  { name: "회동수원지(수영강)", x: 1002.2, y: 451.4, r: 8 },
  { name: "회동수원지(동쪽 물줄기)", x: 1011.7, y: 446, r: 6 },
];

/**
 * 걷기 루트용으로 따로 그리는 보행 다리 (강 중심선에 직각, 양쪽 강변까지)
 * 수영2호교: 카카오 좌표(35.16144, 129.13158)를 지도 좌표로 환산(≈1044,805)해 수영강 하류 중심선 위 가장 가까운 곳에 둠.
 * 수영만요트경기장(1069,798) 서쪽, 강어귀 바로 위
 */
export const FOOT_BRIDGES: { name: string; from: [number, number]; to: [number, number] }[] = [
  { name: "수영2호교", from: [1036.3, 804.1], to: [1051.7, 792.9] },
];
