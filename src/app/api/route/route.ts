import type { NextRequest } from "next/server";

// 부산과 주변만 받음 (아무 곳이나 조회해 쿼터를 쓰지 못하게)
const inBusan = (lat: number, lng: number) => lat > 34.8 && lat < 35.5 && lng > 128.7 && lng < 129.4;

/**
 * 두 지점 사이 카카오 경로 검색 시간(초). 키는 서버에만 둔다.
 * 카카오 경로 값은 보여준 뒤 버려야 하므로 저장·캐시하지 않는다.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const mode = q.get("mode");
  const [sy, sx, ey, ex] = ["sy", "sx", "ey", "ex"].map((k) => Number(q.get(k)));
  if ((mode !== "transit" && mode !== "car") || !inBusan(sy, sx) || !inBusan(ey, ex)) {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return Response.json({ error: "경로 검색이 아직 설정되지 않았어요" }, { status: 503 });

  const url =
    mode === "car"
      ? `https://apis-navi.kakaomobility.com/v1/directions?${new URLSearchParams({ origin: `${sx},${sy}`, destination: `${ex},${ey}`, summary: "true" })}`
      : `https://dapi.kakao.com/v2/routing/publictraffic?${new URLSearchParams({ start_x: String(sx), start_y: String(sy), end_x: String(ex), end_y: String(ey) })}`;
  try {
    const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Kakao ${res.status}`);
    const data = await res.json();
    // 대중교통은 카카오가 첫 번째로 추천한 경로
    const seconds: unknown =
      mode === "car"
        ? data.routes?.[0]?.summary?.duration
        : data.routes?.[0]?.properties?.totalTime;
    if (typeof seconds !== "number") return Response.json({ error: "경로를 찾지 못했어요" }, { status: 404 });
    return Response.json({ seconds }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("경로 검색 실패:", e instanceof Error ? e.message : e);
    return Response.json({ error: "경로를 불러오지 못했어요" }, { status: 502 });
  }
}
