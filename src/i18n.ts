// The site in English, Simplified Chinese, Japanese and German. English texts are written where they're used, as t("Text"),
// and src/locales has one file per language with every translation under its English text. Changing an English text means
// changing its key in each file; the build stops at a text without a translation. The FAQ has a list per language
// in its component, and the guides a file per language (src/pages/ja/guides).
// Language follows the address (/zh/, /ja/, /de/), never a redirect.
import de from "./locales/de.json";
import ja from "./locales/ja.json";
import zh from "./locales/zh.json";

interface Language { prefix: string; lang: string; og: string; name: string; offer?: string; texts?: Record<string, string> }

/** Every language, by the start of its addresses. `lang` marks the page; `name` and `offer` are written in the language itself. */
export const languages: Record<string, Language> = {
  en: { prefix: "", lang: "en", og: "en_US", name: "English" },
  zh: { prefix: "/zh", lang: "zh-Hans", og: "zh_CN", name: "简体中文", offer: "查看简体中文版", texts: zh },
  ja: { prefix: "/ja", lang: "ja", og: "ja_JP", name: "日本語", offer: "日本語版を見る", texts: ja },
  de: { prefix: "/de", lang: "de", og: "de_DE", name: "Deutsch", offer: "Zur deutschen Version", texts: de },
};

/** Pages that exist in every language. Links to any other page stay in English. */
export const translatedPages = [
  "/", "/comparisons/", "/download/", "/updates/",
  "/guides/open-gate-iphone/", "/guides/iphone-teleprompter/", "/guides/apple-log-lut-iphone/",
];

export function i18n(url: URL) {
  const id = /^\/(zh|ja|de)\//.exec(url.pathname)?.[1] ?? "en";
  const { prefix, lang, texts } = languages[id];
  const page = url.pathname.slice(prefix.length);

  /** The text in the page's language, with {name} filled in from `values`. */
  const t = (text: string, values: Record<string, string | number> = {}) => {
    const translation = texts ? texts[text] : text;
    if (translation === undefined) throw new Error(`src/locales/${id}.json has no translation of "${text}"`);
    return translation.replace(/\{(\w+)\}/g, (_, name: string) => {
      if (!(name in values)) throw new Error(`No value for {${name}} in "${translation}"`);
      return String(values[name]);
    });
  };

  return {
    id,
    lang,
    english: id === "en",
    /** Chinese and Japanese don't put spaces between words. */
    spaced: id !== "zh" && id !== "ja",
    t,
    /** The address of a page, with any #section, in the current language. */
    path: (to: string) => translatedPages.includes(to.split("#")[0]) ? `${prefix}${to}` : to,
    /** This page in every language, or null when it's only in English. */
    versions: translatedPages.includes(page)
      ? Object.entries(languages).map(([id, language]) => ({ id, ...language, href: `${language.prefix}${page}` }))
      : null,
  };
}
