type Point = { x: number; y: number };

/** 겹치는 번호 원을 서로 gap 이상 떨어질 때까지 조금씩 밀어냄. 안 겹치는 원은 제자리. 같은 입력이면 늘 같은 결과 */
export function spreadPins(points: Point[], gap: number): Point[] {
  const out = points.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < 500; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist >= gap * 0.999) continue;
        // 같은 자리면 방향이 없으므로 순서로 각도를 정함
        const angle = dist > gap * 1e-6 ? Math.atan2(b.y - a.y, b.x - a.x) : (i * 7 + j) * 2.4;
        const push = (gap - dist) / 2;
        a.x -= Math.cos(angle) * push;
        a.y -= Math.sin(angle) * push;
        b.x += Math.cos(angle) * push;
        b.y += Math.sin(angle) * push;
        moved = true;
      }
    if (!moved) break;
  }
  return out;
}
