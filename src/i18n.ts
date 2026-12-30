// The site in English and Simplified Chinese. Short texts are written as t("English", "中文") where they're used, so both are
// changed together; the guides have their own files in src/pages/zh/guides. Language follows the address (/zh/), never a redirect.

/** Pages that also exist under /zh/. Links to any other page stay in English. */
export const translatedPages = [
  "/", "/comparisons/", "/download/", "/updates/",
  "/guides/open-gate-iphone/", "/guides/iphone-teleprompter/", "/guides/apple-log-lut-iphone/",
];

export function i18n(url: URL) {
  const zh = url.pathname.startsWith("/zh/");
  const page = zh ? url.pathname.slice(3) : url.pathname;
  return {
    zh,
    lang: zh ? "zh-Hans" : "en",
    t: (en: string, chinese: string) => (zh ? chinese : en),
    /** The address of a page, with any #section, in the current language. */
    path: (to: string) => (zh && translatedPages.includes(to.split("#")[0]) ? `/zh${to}` : to),
    /** Both addresses of this page, or null when it's only in English. */
    versions: translatedPages.includes(page) ? { en: page, zh: `/zh${page}` } : null,
  };
}
