/**
 * Champ de date avec calendrier (jour, mois, année), basé sur flatpickr, déjà
 * installé par le template. Valeur échangée : "AAAA-MM-JJ" ("" = pas de date).
 * Affichage : JJ/MM/AAAA, mois en liste déroulante, année modifiable.
 */
import { CalendarIcon, XIcon } from "@/icons";
import { useLocale, useTranslations } from "@/i18n";
import flatpickr from "flatpickr";
import { Arabic } from "flatpickr/dist/l10n/ar.js";
import { German } from "flatpickr/dist/l10n/de.js";
import { Spanish } from "flatpickr/dist/l10n/es.js";
import { French } from "flatpickr/dist/l10n/fr.js";
import { useEffect, useRef } from "react";

const LOCALES = { fr: French, ar: Arabic, es: Spanish, de: German } as const;

export default function DatePicker({
  value,
  onChange,
  minToday = false,
  invalid,
  placeholder,
  id,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Interdit les dates passées (dates d'expiration) */
  minToday?: boolean;
  invalid?: boolean;
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const t = useTranslations("ged");
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<flatpickr.Instance | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!inputRef.current) return;
    const instance = flatpickr(inputRef.current, {
      dateFormat: "Y-m-d",
      altInput: true,
      altFormat: "d/m/Y",
      allowInput: true,
      monthSelectorType: "dropdown",
      disableMobile: true,
      minDate: minToday ? "today" : undefined,
      locale: LOCALES[locale as keyof typeof LOCALES] ?? "default",
      onChange: (_dates, dateStr) => onChangeRef.current(dateStr),
    });
    pickerRef.current = Array.isArray(instance) ? instance[0] : instance;
    return () => {
      pickerRef.current?.destroy();
      pickerRef.current = null;
    };
  }, [locale, minToday]);

  // Valeur changée par le formulaire (ouverture en modification, remise à zéro)
  useEffect(() => {
    const picker = pickerRef.current;
    if (!picker) return;
    const current = picker.selectedDates[0]
      ? picker.formatDate(picker.selectedDates[0], "Y-m-d")
      : "";
    if (current !== value) picker.setDate(value || [], false);
  }, [value]);

  useEffect(() => {
    const alt = pickerRef.current?.altInput;
    if (!alt) return;
    alt.setAttribute("aria-invalid", invalid ? "true" : "false");
    if (ariaLabel) alt.setAttribute("aria-label", ariaLabel);
    alt.setAttribute("placeholder", placeholder ?? t("datePlaceholder"));
    if (id) alt.setAttribute("id", id);
  });

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        defaultValue={value}
        className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 pe-16 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden aria-invalid:border-red-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            pickerRef.current?.clear();
            onChange("");
          }}
          aria-label={t("clearDate")}
          className="absolute end-9 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
      <CalendarIcon className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
    </div>
  );
}
