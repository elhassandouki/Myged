import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import ICU from "i18next-icu";
import resourcesToBackend from "i18next-resources-to-backend";
import { initReactI18next } from "react-i18next";

import { mergeMessages } from "@/features/i18n/merge";
import { isLocale, isRtl, routing } from "./routing";

const syncDocument = (lng: string) => {
  const locale = isLocale(lng) ? lng : routing.defaultLocale;
  document.documentElement.lang = locale;
  document.documentElement.dir = isRtl(locale) ? "rtl" : "ltr";
};

i18n.on("languageChanged", syncDocument);

i18n
  .use(ICU)
  .use(LanguageDetector)
  .use(
    // Vite code-splits one chunk per locale JSON.
    // MYGED : les traductions du projet (src/features/i18n/<lng>.json) sont
    // fusionnées avec celles du template (src/messages/<lng>.json).
    resourcesToBackend(async (lng: string) => {
      const [template, project] = await Promise.all([
        import(`../messages/${lng}.json`),
        import(`../features/i18n/${lng}.json`).catch(() => ({ default: {} })),
      ]);
      return mergeMessages(template.default, project.default);
    }),
  )
  .use(initReactI18next)
  .init({
    supportedLngs: [...routing.locales],
    fallbackLng: routing.defaultLocale,
    load: "languageOnly", // "en-US" -> "en"
    ns: ["translation"],
    defaultNS: "translation",
    keySeparator: ".",
    nsSeparator: false, // keys/values may contain ":"
    returnNull: false,
    returnObjects: false,
    interpolation: { escapeValue: false }, // React already escapes
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "locale",
      caches: ["localStorage"],
    },
    react: { useSuspense: true },
  });

export default i18n;
