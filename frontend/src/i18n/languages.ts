import type { ComponentType, SVGProps } from "react";

// Direct imports (not the `@/icons` barrel) keep this module's graph small.
import UsFlagIcon from "@/icons/flag-us.svg?react";
import FranceFlagIcon from "@/icons/flag-fr.svg?react";
import MoroccoFlagIcon from "@/icons/flag-ma.svg?react";
import SpainFlagIcon from "@/icons/flag-es.svg?react";
import GermanyFlagIcon from "@/icons/flag-de.svg?react";

import { type Locale, isRtl, routing } from "./routing";

export interface Language {
  id: Locale;
  /** Native display name. */
  name: string;
  /** Short code shown in compact UI (e.g. the dropdown trigger). */
  shortName: string;
  FlagIcon: ComponentType<SVGProps<SVGSVGElement>>;
  badge?: string;
}

export const languages: readonly Language[] = [
  { id: "fr", name: "Français", shortName: "FR", FlagIcon: FranceFlagIcon },
  { id: "ar", name: "العربية", shortName: "AR", FlagIcon: MoroccoFlagIcon },
  { id: "en", name: "English", shortName: "EN", FlagIcon: UsFlagIcon },
  { id: "es", name: "Español", shortName: "ES", FlagIcon: SpainFlagIcon },
  { id: "de", name: "Deutsch", shortName: "DE", FlagIcon: GermanyFlagIcon },
];

const defaultLanguage = languages.find(
  (l) => l.id === routing.defaultLocale,
) as Language;

export const getLanguage = (locale: Locale): Language =>
  languages.find((l) => l.id === locale) ?? defaultLanguage;

export { isRtl };
