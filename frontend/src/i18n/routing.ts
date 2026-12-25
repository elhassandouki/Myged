export const routing = {
  // MYGED : français, arabe et anglais uniquement
  locales: ["fr", "ar", "en"] as const,
  defaultLocale: "fr",
} as const;

export type Locale = (typeof routing.locales)[number];

export const isLocale = (v: unknown): v is Locale =>
  routing.locales.includes(v as Locale);

const RTL_LOCALES: readonly Locale[] = ["ar"];

/** Kept here (not in languages.ts) so config.ts doesn't pull in the icon barrel. */
export const isRtl = (locale: Locale): boolean => RTL_LOCALES.includes(locale);
