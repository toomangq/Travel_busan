/** 좌표로 카카오맵을 여는 링크 */
export function kakaoPlaceUrl(p: { name: string; lat: number; lng: number }) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(p.name.replace(/,/g, " "))},${p.lat},${p.lng}`;
}
