/**
 * Choix des étiquettes d'un document, sans écran de gestion séparé :
 *  - étiquettes par défaut de la plateforme (proposées à tous) ;
 *  - étiquettes personnelles, créées ici en tapant un nom puis Entrée,
 *    visibles par leur seul créateur (POST /api/my-tags).
 */
import type { Tag } from "@/features/ged/api/types";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { PlusIcon, TagIcon, XIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { api, errorMessage } from "@/services/api-client";
import { useState, type KeyboardEvent } from "react";

const PALETTE = [
  "#465FFF",
  "#12B76A",
  "#F79009",
  "#7A5AF8",
  "#EE46BC",
  "#0BA5EC",
];

export function TagChip({
  tag,
  onRemove,
}: {
  tag: Pick<Tag, "name" | "color" | "user_id">;
  onRemove?: () => void;
}) {
  const t = useTranslations("ged");
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-gray-700 dark:text-gray-200"
      style={{
        borderColor: `${tag.color ?? "#94A3B8"}55`,
        backgroundColor: `${tag.color ?? "#94A3B8"}14`,
      }}
      title={tag.user_id ? t("tagPicker.personalTitle") : undefined}
    >
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: tag.color ?? "#94A3B8" }}
      />
      <span className="max-w-40 truncate">{tag.name}</span>
      {tag.user_id ? (
        <span className="text-gray-400">·&nbsp;{t("tagPicker.mine")}</span>
      ) : null}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("tagPicker.remove", { name: tag.name })}
          className="-me-1 rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700 dark:hover:bg-gray-700"
        >
          <XIcon className="size-3" />
        </button>
      )}
    </span>
  );
}

export default function TagPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("ged");
  const { lookups, reload } = useLookups();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const tags = lookups.tags;
  const chosen = selected
    .map((id) => tags.find((tag) => String(tag.id) === id))
    .filter((tag): tag is Tag => Boolean(tag));
  const q = query.trim().toLocaleLowerCase();
  const available = tags.filter(
    (tag) =>
      !selected.includes(String(tag.id)) &&
      (!q || tag.name.toLocaleLowerCase().includes(q)),
  );
  const defaults = available.filter((tag) => !tag.user_id);
  const mine = available.filter((tag) => tag.user_id);
  const exactExists = tags.some((tag) => tag.name.toLocaleLowerCase() === q);

  const add = (id: number) => {
    onChange([...selected, String(id)]);
    setQuery("");
  };

  const create = async () => {
    const name = query.trim();
    if (!name || creating) return;
    setCreating(true);
    setError("");
    try {
      const tag = await api<Tag>("/my-tags", {
        method: "POST",
        body: JSON.stringify({
          name,
          color:
            PALETTE[
              tags.filter((item) => item.user_id).length % PALETTE.length
            ],
        }),
      });
      await reload();
      if (!selected.includes(String(tag.id)))
        onChange([...selected, String(tag.id)]);
      setQuery("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const match = available.find((tag) => tag.name.toLocaleLowerCase() === q);
    if (match) add(match.id);
    else if (available.length === 1 && q) add(available[0].id);
    else void create();
  };

  const group = (label: string, items: Tag[]) =>
    items.length > 0 && (
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium tracking-wide text-gray-400 uppercase">
          {label}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {items.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => add(tag.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-gray-300 px-2.5 py-0.5 text-xs text-gray-600 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-600 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-brand-500/10"
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: tag.color ?? "#94A3B8" }}
              />
              {tag.name}
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
      <div className="flex min-h-7 flex-wrap gap-1.5">
        {chosen.length === 0 && (
          <span className="text-sm text-gray-400">{t("tagPicker.none")}</span>
        )}
        {chosen.map((tag) => (
          <TagChip
            key={tag.id}
            tag={tag}
            onRemove={() =>
              onChange(selected.filter((id) => id !== String(tag.id)))
            }
          />
        ))}
      </div>
      <div className="relative">
        <TagIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={50}
          placeholder={t("tagPicker.placeholder")}
          className="h-10 w-full rounded-lg border border-gray-300 bg-transparent ps-9 pe-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:text-white/90"
        />
      </div>
      {group(t("tagPicker.defaults"), defaults)}
      {group(t("tagPicker.mineGroup"), mine)}
      {q && !exactExists && (
        <button
          type="button"
          onClick={() => void create()}
          disabled={creating}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-400"
        >
          <PlusIcon className="size-4" />
          {t("tagPicker.create", { name: query.trim() })}
        </button>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t("tagPicker.hint")}
      </p>
    </div>
  );
}
