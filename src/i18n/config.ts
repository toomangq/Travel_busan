/** 서비스 언어. 주소 첫 칸(/en 등)·쿠키 값과 같음 */
export const LANGS = ["ko", "en", "ja", "zh-TW", "zh-CN"] as const;
export type Lang = (typeof LANGS)[number];

/** 고르는 화면·버튼에 보이는 이름 (어느 언어 화면에서든 그 언어로) */
export const LANG_NAMES: Record<Lang, string> = { ko: "한국어", en: "English", ja: "日本語", "zh-TW": "繁體中文", "zh-CN": "简体中文" };

/** 고른 언어를 기억하는 쿠키. "/" 로 들어오면 proxy.ts 가 이 언어 지도로 보냄 */
export const LANG_COOKIE = "tb-lang";
const YEAR = 60 * 60 * 24 * 365;

export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

/** 브라우저에서 고른 언어 기억하기 */
export function rememberLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${YEAR}; samesite=lax`;
}
