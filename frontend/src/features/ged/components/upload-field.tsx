/**
 * MYGED : champ « ajouter un fichier » avec l'icône d'envoi.
 * Zone cliquable (ou dépôt par glisser-déposer) ; une fois le fichier choisi,
 * son nom et sa taille s'affichent avec un bouton pour le retirer.
 *
 * `onSelect(file)` reçoit le fichier choisi (ou null) ; s'il renvoie false,
 * le fichier est refusé (format, taille…) et le champ est vidé.
 */
import { formatBytes } from "@/features/ged/utils/format";
import { FileIcon, UploadIcon, XIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { type DragEvent, useId, useRef, useState } from "react";

export default function UploadField({
  file,
  onSelect,
  accept,
  invalid,
  hint,
  id,
}: {
  file: File | null;
  onSelect: (file: File | null) => boolean | void;
  accept?: string;
  invalid?: boolean;
  /** Formats et taille maximale, affichés sous le texte */
  hint?: string;
  id?: string;
}) {
  const t = useTranslations("ged.uploadField");
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = (picked: File | null) => {
    const accepted = onSelect(picked);
    if (accepted === false && inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const clear = () => {
    if (inputRef.current) inputRef.current.value = "";
    onSelect(null);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) pick(dropped);
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        aria-invalid={invalid}
        onChange={(event) => pick(event.target.files?.[0] ?? null)}
      />
      {file ? (
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl border bg-gray-50 px-3.5 py-3 dark:bg-white/3",
            invalid ? "border-red-500" : "border-gray-200 dark:border-gray-800",
          )}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
            <FileIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
              {file.name}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatBytes(file.size)}
            </span>
          </span>
          <label
            htmlFor={inputId}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
          >
            {t("change")}
          </label>
          <button
            type="button"
            onClick={clear}
            aria-label={t("remove")}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5 dark:hover:text-gray-200"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
            dragging
              ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
              : invalid
                ? "border-red-500"
                : "border-gray-300 hover:border-brand-400 hover:bg-gray-50 dark:border-gray-700 dark:hover:border-brand-500/60 dark:hover:bg-white/3",
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
            <UploadIcon className="size-5" />
          </span>
          <span className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-medium text-brand-600 dark:text-brand-400">
              {t("choose")}
            </span>{" "}
            {t("orDrop")}
          </span>
          {hint && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </span>
          )}
        </label>
      )}
    </div>
  );
}
