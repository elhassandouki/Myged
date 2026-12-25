/**
 * Champ de date avec calendrier (jour, mois, année).
 * Valeur échangée : "AAAA-MM-JJ" ("" = pas de date). Affichage et saisie : JJ/MM/AAAA.
 *
 * MYGED : le calendrier est un Popover Base UI, la même mécanique que les
 * fenêtres (Dialog). Avec flatpickr, le calendrier était ajouté à la fin de la
 * page, hors de la fenêtre : un clic dedans était pris pour un clic à
 * l'extérieur et fermait le formulaire. Ici le calendrier fait partie de la
 * fenêtre : choisir une date ne ferme que le calendrier.
 *
 * - Clic dans le champ ou sur l'icône : ouvre le calendrier.
 * - Saisie au clavier : les « / » s'ajoutent tout seuls (15032026 → 15/03/2026).
 * - Calendrier : mois et année en listes, flèches, « Aujourd'hui », « Effacer »,
 *   navigation au clavier (flèches, Page préc./suiv., Début/Fin, Entrée, Échap).
 */
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
} from "@/icons";
import { isRtl, useLocale, useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { Popover } from "@base-ui/react/popover";
import {
  addDays,
  addMonths,
  endOfWeek,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { type KeyboardEvent, useMemo, useRef, useState } from "react";

const INTL_LOCALES: Record<string, string> = {
  fr: "fr-FR",
  en: "en-GB",
  ar: "ar-MA",
};
const WEEK_STARTS_ON = 1; // lundi
const FIRST_YEAR = 1950;

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "AAAA-MM-JJ" → Date locale (sans décalage de fuseau), sinon null. */
function fromIso(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

const display = (value: string) => {
  const d = fromIso(value);
  return d
    ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
    : "";
};

/** Garde les chiffres et ajoute les « / » : "1503" → "15/03". */
function mask(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** "JJ/MM/AAAA" complet et valide → Date, sinon null. */
function parseTyped(text: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
    ? d
    : null;
}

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
  const rtl = isRtl(locale);
  const intl = INTL_LOCALES[locale] ?? "fr-FR";

  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const openedFromInput = useRef(false);

  const selected = fromIso(value);
  // Date du jour, relue à chaque ouverture du calendrier
  const [today, setToday] = useState(() => startOfDay(new Date()));
  const minDate = minToday ? today : null;
  const isDisabled = (d: Date) => (minDate ? isBefore(d, minDate) : false);

  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => display(value));
  const [view, setView] = useState(() => startOfMonth(selected ?? today));
  const [focusDate, setFocusDate] = useState(() => selected ?? today);

  // Valeur changée par le formulaire (ouverture en modification, remise à zéro)
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setText(display(value));
    const d = fromIso(value);
    if (d) {
      setView(startOfMonth(d));
      setFocusDate(d);
    }
  }

  const typed = parseTyped(text);
  const typedInvalid = text.length === 10 && (!typed || isDisabled(typed));

  const monthNames = useMemo(() => {
    const f = new Intl.DateTimeFormat(intl, { month: "long" });
    return Array.from({ length: 12 }, (_, m) => {
      const name = f.format(new Date(2024, m, 1));
      return name.charAt(0).toLocaleUpperCase(intl) + name.slice(1);
    });
  }, [intl]);

  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(intl, {
      weekday: locale === "ar" ? "narrow" : "short",
    });
    const monday = startOfWeek(new Date(2024, 0, 3), {
      weekStartsOn: WEEK_STARTS_ON,
    });
    return Array.from({ length: 7 }, (_, i) => {
      const name = f.format(addDays(monday, i)).replace(/\.$/, "");
      return name.charAt(0).toLocaleUpperCase(intl) + name.slice(1);
    });
  }, [intl, locale]);

  const fullDate = useMemo(
    () => new Intl.DateTimeFormat(intl, { dateStyle: "full" }),
    [intl],
  );

  // Toujours 6 semaines : la hauteur du calendrier ne saute pas d'un mois à l'autre
  const days = useMemo(() => {
    const first = startOfWeek(view, { weekStartsOn: WEEK_STARTS_ON });
    return Array.from({ length: 42 }, (_, i) => addDays(first, i));
  }, [view]);

  const currentYear = today.getFullYear();
  const firstYear = Math.min(
    minToday ? currentYear : FIRST_YEAR,
    view.getFullYear(),
    selected?.getFullYear() ?? currentYear,
  );
  const lastYear = Math.max(currentYear + 30, view.getFullYear());
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, i) => firstYear + i,
  );

  const prevDisabled =
    minDate !== null && !isBefore(startOfMonth(minDate), view);

  const openCalendar = (fromInput: boolean) => {
    openedFromInput.current = fromInput;
    const now = startOfDay(new Date());
    const disabledNow = (d: Date) => minToday && isBefore(d, now);
    const start = selected ?? (typed && !disabledNow(typed) ? typed : now);
    setToday(now);
    setView(startOfMonth(start));
    setFocusDate(start);
    setOpen(true);
  };

  const choose = (d: Date) => {
    if (isDisabled(d)) return;
    onChange(toIso(d));
    setText(display(toIso(d)));
    setOpen(false);
  };

  const clear = () => {
    setText("");
    onChange("");
  };

  const goToMonth = (month: Date) => {
    const next = startOfMonth(month);
    setView(next);
    // Le jour sélectionnable au clavier reste dans le mois affiché
    const day = Math.min(focusDate.getDate(), 28);
    setFocusDate(new Date(next.getFullYear(), next.getMonth(), day));
  };

  const focusDay = () =>
    requestAnimationFrame(() =>
      gridRef.current
        ?.querySelector<HTMLButtonElement>('[data-focus="true"]')
        ?.focus(),
    );

  const moveFocus = (d: Date) => {
    setFocusDate(d);
    // Jour déjà affiché : focus immédiat (pas de décalage si on tape vite)
    const button = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${toIso(d)}"]`,
    );
    if (button) button.focus();
    else {
      setView(startOfMonth(d));
      focusDay();
    }
  };

  const onGridKeyDown = (event: KeyboardEvent) => {
    const step = rtl ? -1 : 1;
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focusDate, -step),
      ArrowRight: () => addDays(focusDate, step),
      ArrowUp: () => addDays(focusDate, -7),
      ArrowDown: () => addDays(focusDate, 7),
      PageUp: () => addMonths(focusDate, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focusDate, event.shiftKey ? 12 : 1),
      Home: () => startOfWeek(focusDate, { weekStartsOn: WEEK_STARTS_ON }),
      End: () => endOfWeek(focusDate, { weekStartsOn: WEEK_STARTS_ON }),
    };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(focusDate);
      return;
    }
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      moveFocus(move());
    }
  };

  const fieldPlaceholder = placeholder ?? t("datePlaceholder");

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) openCalendar(false);
        else setOpen(false);
      }}
    >
      <div ref={anchorRef} className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          value={text}
          placeholder={fieldPlaceholder}
          aria-label={ariaLabel}
          aria-invalid={invalid || typedInvalid}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) openCalendar(true);
          }}
          onChange={(event) => {
            const next = mask(event.target.value);
            setText(next);
            if (next === "") {
              if (value) onChange("");
              return;
            }
            const d = parseTyped(next);
            if (d && !isDisabled(d)) {
              onChange(toIso(d));
              setView(startOfMonth(d));
              setFocusDate(d);
            }
          }}
          onBlur={() => {
            // Saisie incomplète ou invalide : on revient à la date retenue
            if (!parseTyped(text) || typedInvalid) setText(display(value));
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              openCalendar(false);
              focusDay();
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            } else if (event.key === "Tab" || event.key === "Enter") {
              setOpen(false);
            }
          }}
          className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 pe-16 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden aria-invalid:border-red-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        />
        {text && (
          <button
            type="button"
            onClick={() => {
              clear();
              inputRef.current?.focus();
            }}
            aria-label={t("clearDate")}
            className="absolute end-9 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
          >
            <XIcon className="size-3.5" />
          </button>
        )}
        <Popover.Trigger
          aria-label={t("datePicker.open")}
          className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200"
        >
          <CalendarIcon className="size-5" />
        </Popover.Trigger>
      </div>

      <Popover.Portal>
        <Popover.Positioner
          anchor={anchorRef}
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="isolate z-120 outline-none"
        >
          <Popover.Popup
            initialFocus={() =>
              openedFromInput.current
                ? false
                : (gridRef.current?.querySelector<HTMLElement>(
                    '[data-focus="true"]',
                  ) ?? true)
            }
            finalFocus={inputRef}
            aria-label={t("datePicker.dialog")}
            className="w-75 origin-(--transform-origin) rounded-2xl border border-gray-200 bg-white p-4 text-gray-700 shadow-theme-lg outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToMonth(addMonths(view, -1))}
                disabled={prevDisabled}
                aria-label={t("datePicker.previousMonth")}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-30 dark:text-gray-300 dark:hover:bg-white/5"
              >
                <ChevronLeftIcon className="size-4.5 rtl:rotate-180" />
              </button>
              <span className="relative min-w-0 flex-1">
                <select
                  value={view.getMonth()}
                  onChange={(event) =>
                    goToMonth(
                      new Date(
                        view.getFullYear(),
                        Number(event.target.value),
                        1,
                      ),
                    )
                  }
                  aria-label={t("datePicker.month")}
                  className="h-8 w-full cursor-pointer appearance-none rounded-lg border-0 bg-transparent bg-none ps-2 pe-6 text-sm font-semibold text-gray-800 hover:bg-gray-100 focus:ring-2 focus:ring-brand-500/20 focus:outline-hidden dark:text-white/90 dark:hover:bg-white/5"
                >
                  {monthNames.map((name, m) => (
                    <option
                      key={name}
                      value={m}
                      disabled={
                        minDate !== null &&
                        isBefore(
                          new Date(view.getFullYear(), m + 1, 0),
                          minDate,
                        )
                      }
                      className="dark:bg-gray-900"
                    >
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute end-1.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              </span>
              <span className="relative w-20 shrink-0">
                <select
                  value={view.getFullYear()}
                  onChange={(event) => {
                    let next = new Date(
                      Number(event.target.value),
                      view.getMonth(),
                      1,
                    );
                    if (minDate && isBefore(next, startOfMonth(minDate))) {
                      next = startOfMonth(minDate);
                    }
                    goToMonth(next);
                  }}
                  aria-label={t("datePicker.year")}
                  className="h-8 w-full cursor-pointer appearance-none rounded-lg border-0 bg-transparent bg-none ps-2 pe-6 text-sm font-semibold text-gray-800 hover:bg-gray-100 focus:ring-2 focus:ring-brand-500/20 focus:outline-hidden dark:text-white/90 dark:hover:bg-white/5"
                >
                  {years.map((year) => (
                    <option
                      key={year}
                      value={year}
                      className="dark:bg-gray-900"
                    >
                      {year}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute end-1.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              </span>
              <button
                type="button"
                onClick={() => goToMonth(addMonths(view, 1))}
                aria-label={t("datePicker.nextMonth")}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
              >
                <ChevronRightIcon className="size-4.5 rtl:rotate-180" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-7 text-center text-xs font-medium text-gray-400 dark:text-gray-500">
              {weekdays.map((name, i) => (
                <span key={i} className="py-1.5">
                  {name}
                </span>
              ))}
            </div>
            <div
              ref={gridRef}
              onKeyDown={onGridKeyDown}
              className="grid grid-cols-7 gap-y-0.5"
            >
              {days.map((d) => {
                const outside = !isSameMonth(d, view);
                const disabled = isDisabled(d);
                const isSelected = selected !== null && isSameDay(d, selected);
                const isToday = isSameDay(d, today);
                const focus = isSameDay(d, focusDate);
                return (
                  <button
                    key={d.getTime()}
                    type="button"
                    tabIndex={focus ? 0 : -1}
                    data-focus={focus}
                    data-date={toIso(d)}
                    disabled={disabled}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={fullDate.format(d)}
                    onClick={() => choose(d)}
                    onFocus={() => {
                      if (!focus) setFocusDate(d);
                    }}
                    className={cn(
                      "mx-auto flex size-9 items-center justify-center rounded-full text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
                      isSelected
                        ? "bg-brand-500 font-semibold text-white hover:bg-brand-600"
                        : isToday
                          ? "font-semibold text-brand-500 ring-1 ring-brand-500/40 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
                          : outside
                            ? "text-gray-300 hover:bg-gray-100 dark:text-gray-600 dark:hover:bg-white/5"
                            : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5",
                      disabled && "pointer-events-none opacity-35",
                    )}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-800">
              <button
                type="button"
                onClick={() => {
                  if (value) clear();
                  setOpen(false);
                }}
                className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200"
              >
                {value ? t("datePicker.clear") : t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => choose(today)}
                className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-600 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-400 dark:hover:bg-brand-500/25"
              >
                {t("datePicker.today")}
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
