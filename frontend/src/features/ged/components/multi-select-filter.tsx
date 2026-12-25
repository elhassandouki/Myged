/**
 * MYGED — filtre à choix multiple (étiquettes de la page Documents) :
 * cases à cocher dans un menu déroulant, recherche, et choix entre
 * « toutes les étiquettes choisies » et « au moins une ».
 */
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { Popover } from "@base-ui/react/popover";
import { useMemo, useState } from "react";

export interface MultiOption {
  id: string;
  label: string;
  color?: string | null;
}

export default function MultiSelectFilter({
  ariaLabel,
  allLabel,
  options,
  selected,
  match,
  onChange,
  onMatchChange,
  className,
}: {
  ariaLabel: string;
  /** Texte affiché quand rien n'est choisi (« Toutes les étiquettes ») */
  allLabel: string;
  options: MultiOption[];
  selected: string[];
  match: "all" | "any";
  onChange: (next: string[]) => void;
  onMatchChange: (next: "all" | "any") => void;
  className?: string;
}) {
  const t = useTranslations("ged");
  const [query, setQuery] = useState("");

  const chosen = options.filter((option) => selected.includes(option.id));
  const summary =
    chosen.length === 0
      ? allLabel
      : chosen.length === 1
        ? chosen[0].label
        : t("multiFilter.count", { count: chosen.length });

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return q
      ? options.filter((option) => option.label.toLocaleLowerCase().includes(q))
      : options;
  }, [options, query]);

  const toggle = (id: string) =>
    onChange(
      selected.includes(id)
        ? selected.filter((value) => value !== id)
        : [...selected, id],
    );

  return (
    <Popover.Root onOpenChange={(open) => !open && setQuery("")}>
      <Popover.Trigger
        aria-label={ariaLabel}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-[10px] border border-gray-300 bg-white px-4 text-start text-sm text-gray-800 outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90",
          chosen.length > 0 && "border-brand-300 dark:border-brand-500/60",
          className,
        )}
      >
        <span className="truncate">{summary}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-4 shrink-0 text-gray-500"
        >
          <path
            d="M5 7.5 10 12.5 15 7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="isolate z-120 outline-none"
        >
          <Popover.Popup
            aria-label={ariaLabel}
            className="w-72 origin-(--transform-origin) rounded-2xl border border-gray-200 bg-white p-3 text-gray-700 shadow-theme-lg outline-none data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
          >
            {options.length > 8 && (
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("multiFilter.search")}
                className="mb-2 h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-brand-300 dark:border-gray-700 dark:bg-gray-900"
              />
            )}
            <ul className="max-h-60 overflow-y-auto py-1">
              {visible.map((option) => {
                const checked = selected.includes(option.id);
                return (
                  <li key={option.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(option.id)}
                        className="size-4 rounded border-gray-300 accent-brand-500"
                      />
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: option.color || "#98A2B3" }}
                      />
                      <span className="truncate">{option.label}</span>
                    </label>
                  </li>
                );
              })}
              {visible.length === 0 && (
                <li className="px-2 py-1.5 text-sm text-gray-500">
                  {t("multiFilter.none")}
                </li>
              )}
            </ul>
            <div className="mt-2 border-t border-gray-100 pt-3 dark:border-gray-800">
              <p className="mb-1.5 text-xs text-gray-500 dark:text-gray-400">
                {t("multiFilter.matchLabel")}
              </p>
              <div
                role="radiogroup"
                aria-label={t("multiFilter.matchLabel")}
                className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/5"
              >
                {(["all", "any"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={match === mode}
                    onClick={() => onMatchChange(mode)}
                    className={cn(
                      "rounded-md px-2 py-1.5 text-xs font-medium",
                      match === mode
                        ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                        : "text-gray-500 hover:text-gray-700 dark:text-gray-400",
                    )}
                  >
                    {t(`multiFilter.${mode}`)}
                  </button>
                ))}
              </div>
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="mt-2 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {t("multiFilter.clear")}
                </button>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
