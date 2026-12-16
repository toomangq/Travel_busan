/** 좌표로 구글 지도를 여는 링크 (외국어 화면용). 지도 링크 형식이라 API 키가 필요 없음 */
export const googleMapUrl = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

/** 좌표로 카카오맵을 여는 링크 */
export function kakaoPlaceUrl(p: { name: string; lat: number; lng: number }) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(p.name.replace(/,/g, " "))},${p.lat},${p.lng}`;
}
