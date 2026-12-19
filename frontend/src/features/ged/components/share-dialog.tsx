/**
 * Partage d'un document ou d'un dossier avec une ou plusieurs personnes et/ou
 * services en une fois (un partage par destinataire, RG16 / RG17).
 * POST /api/documents/{id}/shares ou /api/folders/{id}/shares.
 */
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  AlertMessage,
  selectClassName,
} from "@/features/ged/components/ged-ui";
import DatePicker from "@/features/ged/components/date-picker";
import { useAuth } from "@/features/auth/use-auth";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { SearchIcon, XIcon } from "@/icons";
import { fromDateTimeLocal } from "@/features/ged/utils/format";
import { useTranslations } from "@/i18n";
import { api, errorMessage } from "@/services/api-client";
import { useState, type FormEvent } from "react";

export interface ShareTarget {
  type: "document" | "folder";
  id: number;
  label: string;
}

export default function ShareDialog({
  open,
  onOpenChange,
  target,
  onShared,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ShareTarget;
  onShared?: () => void;
}) {
  const t = useTranslations("ged");
  const { lookups } = useLookups();
  const { user } = useAuth();
  /** Destinataires choisis : "user:12", "department:3" */
  const [recipients, setRecipients] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [accessLevel, setAccessLevel] = useState("view");
  // Sans date : le partage reste actif jusqu'à ce qu'on le retire.
  const [withExpiry, setWithExpiry] = useState(false);
  const [expiresOn, setExpiresOn] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const candidates = [
    ...lookups.users
      .filter((item) => item.id !== user?.id && item.is_active !== false)
      .map((item) => ({
        key: `user:${item.id}`,
        label: item.name,
        detail: item.email,
        kind: "user" as const,
      })),
    ...lookups.departments.map((item) => ({
      key: `department:${item.id}`,
      label: item.name,
      detail: t("wholeDepartment"),
      kind: "department" as const,
    })),
  ];
  const labelOf = (key: string) =>
    candidates.find((item) => item.key === key)?.label ?? key;
  const q = search.trim().toLocaleLowerCase();
  const matches = candidates.filter(
    (item) =>
      !recipients.includes(item.key) &&
      (!q ||
        item.label.toLocaleLowerCase().includes(q) ||
        item.detail?.toLocaleLowerCase().includes(q)),
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (recipients.length === 0) {
      setError(t("shareRecipientRequired"));
      return;
    }
    if (withExpiry && !expiresOn) {
      setError(t("shareExpiryRequired"));
      return;
    }
    setSubmitting(true);
    setError("");
    const failures: string[] = [];
    const done: string[] = [];
    for (const key of recipients) {
      const [kind, id] = key.split(":");
      try {
        await api(
          `/${target.type === "document" ? "documents" : "folders"}/${target.id}/shares`,
          {
            method: "POST",
            body: JSON.stringify({
              user_id: kind === "user" ? Number(id) : null,
              department_id: kind === "department" ? Number(id) : null,
              access_level: accessLevel,
              // Le partage s'arrête à la fin du jour choisi (heure locale)
              expires_at: withExpiry ? fromDateTimeLocal(expiresOn) : null,
            }),
          },
        );
        done.push(key);
      } catch (err) {
        failures.push(`${labelOf(key)} : ${errorMessage(err)}`);
      }
    }
    setSubmitting(false);
    if (done.length) onShared?.();
    if (failures.length) {
      // On garde seulement les destinataires en échec pour pouvoir réessayer
      setRecipients((current) => current.filter((key) => !done.includes(key)));
      setError(failures.join("\n"));
      return;
    }
    setRecipients([]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="pe-10">
          <DialogTitle>{t("shareTitle", { name: target.label })}</DialogTitle>
          <DialogDescription>
            {t(
              target.type === "folder"
                ? "shareFolderDescription"
                : "shareDocumentDescription",
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => void submit(event)}
          className="space-y-4"
          noValidate
        >
          <AlertMessage>
            {error &&
              error.split("\n").map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
          </AlertMessage>
          <Field>
            <FieldLabel>{t("recipients")}</FieldLabel>
            {recipients.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recipients.map((key) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                  >
                    {key.startsWith("department:") && (
                      <span className="text-brand-400">
                        {t("departmentShort")} ·
                      </span>
                    )}
                    {labelOf(key)}
                    <button
                      type="button"
                      aria-label={t("tagPicker.remove", { name: labelOf(key) })}
                      onClick={() =>
                        setRecipients((current) =>
                          current.filter((item) => item !== key),
                        )
                      }
                      className="rounded-full p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/20"
                    >
                      <XIcon className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("recipientSearch")}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent ps-9 pe-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:text-white/90"
              />
            </div>
            <ul className="max-h-44 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-700">
              {matches.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setRecipients((current) => [...current, item.key]);
                      setSearch("");
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-gray-800 dark:text-white/90">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                        {item.detail}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                      {t(
                        item.kind === "user"
                          ? "fields.user_id"
                          : "fields.department_id",
                      )}
                    </span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && (
                <li className="px-3 py-2 text-sm text-gray-500">
                  {t("noRecipientMatch")}
                </li>
              )}
            </ul>
          </Field>
          <Field>
            <FieldLabel>{t("fields.access_level")}</FieldLabel>
            <select
              value={accessLevel}
              onChange={(event) => setAccessLevel(event.target.value)}
              className={selectClassName}
            >
              {["view", "download", "edit"].map((level) => (
                <option key={level} value={level}>
                  {t(`values.access_level.${level}`)}
                </option>
              ))}
            </select>
          </Field>
          <p className="-mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t(`accessLevelHelp.${accessLevel}`)}
          </p>
          <Field>
            <FieldLabel>{t("shareDuration")}</FieldLabel>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[false, true].map((limited) => (
                <label
                  key={String(limited)}
                  className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${
                    withExpiry === limited
                      ? "border-brand-400 bg-brand-50 dark:border-brand-700 dark:bg-brand-500/10"
                      : "border-gray-200 dark:border-gray-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="share-duration"
                    checked={withExpiry === limited}
                    onChange={() => setWithExpiry(limited)}
                    className="mt-0.5 size-4 accent-brand-500"
                  />
                  <span>
                    <span className="block font-medium text-gray-800 dark:text-white/90">
                      {t(limited ? "shareUntilDate" : "shareUnlimited")}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {t(limited ? "shareUntilDateHelp" : "shareUnlimitedHelp")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {withExpiry && (
              <DatePicker
                ariaLabel={t("fields.expires_at")}
                minToday
                value={expiresOn}
                onChange={setExpiresOn}
              />
            )}
          </Field>
          <DialogFooter className="mx-0 mb-0 p-0 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? t("saving")
                : recipients.length > 1
                  ? t("shareWithCount", { count: recipients.length })
                  : t("share")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
