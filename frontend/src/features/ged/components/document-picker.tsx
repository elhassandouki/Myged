/**
 * Champ de recherche d'un document pour une demande d'accès.
 * L'utilisateur tape quelques lettres de la référence OU du titre ; la liste se
 * filtre au fil de la saisie (GET /api/access-requests/documents?q=).
 * Navigation au clavier : flèches, Entrée, Échap.
 */
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { DocumentSuggestion } from "@/features/ged/api/types";
import { SearchIcon, XIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { api, errorMessage } from "@/services/api-client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export default function DocumentPicker({
  value,
  onChange,
  invalid,
  source = "request",
  initialLabel,
}: {
  /** id du document choisi ("" = aucun) */
  value: string;
  onChange: (id: string, document: DocumentSuggestion | null) => void;
  invalid?: boolean;
  /**
   * « request » : tous les documents (demande d'accès) ;
   * « visible » : seulement ceux que l'utilisateur peut ouvrir (lien public, favori…).
   */
  source?: "request" | "visible";
  /** Libellé du document déjà choisi (formulaire ouvert en modification) */
  initialLabel?: string;
}) {
  const t = useTranslations("ged");
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DocumentSuggestion[]>([]);
  const [selected, setSelected] = useState<DocumentSuggestion | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  // Formulaire remis à zéro par le parent
  if (!value && selected) setSelected(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const request = ++requestRef.current;
    const timer = window.setTimeout(() => {
      setSearching(true);
      searchDocuments(source, q)
        .then((data) => {
          if (request !== requestRef.current) return;
          setResults(data);
          setActive(0);
          setError("");
        })
        .catch((err: unknown) => {
          if (request === requestRef.current) setError(errorMessage(err));
        })
        .finally(() => {
          if (request === requestRef.current) setSearching(false);
        });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, source]);

  const choose = (document: DocumentSuggestion) => {
    setSelected(document);
    setOpen(false);
    setQuery("");
    onChange(String(document.id), document);
  };

  const clear = () => {
    setSelected(null);
    onChange("", null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const document = results[active];
      if (document) choose(document);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  if (!selected && value && initialLabel) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[10px] border border-gray-200 px-4 py-3 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90">
        <span className="truncate">{initialLabel}</span>
        <button
          type="button"
          onClick={clear}
          aria-label={t("documentPicker.change")}
          className="rounded-md p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <XIcon className="size-4" />
        </button>
      </div>
    );
  }

  if (selected && value) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-[10px] border border-brand-300 bg-brand-50 px-4 py-3 dark:border-brand-800 dark:bg-brand-500/10">
        <div className="min-w-0">
          <p className="font-mono text-xs text-brand-600 dark:text-brand-400">
            {selected.reference}
          </p>
          <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
            {selected.title}
          </p>
          {selected.owner && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("documentPicker.owner", { name: selected.owner })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={clear}
          aria-label={t("documentPicker.change")}
          className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
        >
          <XIcon className="size-4" />
        </button>
      </div>
    );
  }

  const q = query.trim();
  const showList = open && q !== "";

  return (
    <div className="relative">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <Input
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={invalid}
          autoComplete="off"
          value={query}
          placeholder={t("documentPicker.placeholder")}
          className="ps-10"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            if (!event.target.value.trim()) setResults([]);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
        />
      </div>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
        >
          {searching && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-gray-500">{t("loading")}</li>
          )}
          {error && <li className="px-3 py-2 text-sm text-red-500">{error}</li>}
          {!searching && !error && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
              {t("documentPicker.noResult")}
            </li>
          )}
          {results.map((document, index) => (
            <li
              key={document.id}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(document);
              }}
              onMouseEnter={() => setActive(index)}
              className={`cursor-pointer rounded-lg px-3 py-2 ${
                index === active
                  ? "bg-brand-50 dark:bg-brand-500/15"
                  : "hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-brand-600 dark:text-brand-400">
                  <Highlight text={document.reference} query={q} />
                </span>
                {document.pending ? (
                  <Badge variant="light" color="warning" size="sm">
                    {t("documentPicker.pending")}
                  </Badge>
                ) : document.access_level ? (
                  <Badge variant="light" color="success" size="sm">
                    {t("documentPicker.hasAccess", {
                      level: t(`values.access_level.${document.access_level}`),
                    })}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate text-sm text-gray-800 dark:text-white/90">
                <Highlight text={document.title} query={q} />
              </p>
              {document.owner && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t("documentPicker.owner", { name: document.owner })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
        {t(
          source === "visible"
            ? "documentPicker.hintVisible"
            : "documentPicker.hint",
        )}
      </p>
    </div>
  );
}

interface DocumentRow {
  id: number;
  reference: string;
  title: string;
  confidentiality: string;
  owner?: { name: string } | null;
  access_level?: DocumentSuggestion["access_level"];
}

/** Recherche selon la source : demande d'accès ou documents accessibles. */
async function searchDocuments(
  source: "request" | "visible",
  q: string,
): Promise<DocumentSuggestion[]> {
  if (source === "request")
    return api<DocumentSuggestion[]>("/access-requests/documents", {
      query: { q },
    });
  const page = await api<{ data: DocumentRow[] }>("/documents", {
    query: { q, per_page: 10 },
  });
  return page.data.map((row) => ({
    id: row.id,
    reference: row.reference,
    title: row.title,
    confidentiality: row.confidentiality,
    owner: row.owner?.name ?? null,
    access_level: null,
    pending: false,
  }));
}

/** Met en gras les lettres tapées dans la référence ou le titre. */
function Highlight({ text, query }: { text: string; query: string }) {
  const index = query
    ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase())
    : -1;
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded bg-yellow-100 px-0.5 text-inherit dark:bg-yellow-500/30">
        {text.slice(index, index + query.length)}
      </mark>
      {text.slice(index + query.length)}
    </>
  );
}
