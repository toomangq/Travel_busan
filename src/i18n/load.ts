import type { Lang } from "./config";
import type { LangData } from "./localizer";
import { ko } from "./messages/ko";

/** 고른 언어의 번역만 서버에서 읽어 화면에 넘김 (다른 언어는 내려보내지 않음) */
export async function loadLang(lang: Lang): Promise<LangData> {
  switch (lang) {
    case "en": {
      const [m, n, a] = await Promise.all([import("./messages/en"), import("./names/en"), import("@/data/i18n/attractions.en")]);
      return { lang, messages: m.en, names: n.en, attractions: a.TEXTS };
    }
    case "ja": {
      const [m, n, a] = await Promise.all([import("./messages/ja"), import("./names/ja"), import("@/data/i18n/attractions.ja")]);
      return { lang, messages: m.ja, names: n.ja, attractions: a.TEXTS };
    }
    case "zh-TW": {
      const [m, n, a] = await Promise.all([import("./messages/zh-TW"), import("./names/zh-TW"), import("@/data/i18n/attractions.zh-TW")]);
      return { lang, messages: m.zhTW, names: n.zhTW, attractions: a.TEXTS };
    }
    case "zh-CN": {
      const [m, n, a] = await Promise.all([import("./messages/zh-CN"), import("./names/zh-CN"), import("@/data/i18n/attractions.zh-CN")]);
      return { lang, messages: m.zhCN, names: n.zhCN, attractions: a.TEXTS };
    }
    default:
      return { lang, messages: ko, names: null, attractions: null };
  }
}
