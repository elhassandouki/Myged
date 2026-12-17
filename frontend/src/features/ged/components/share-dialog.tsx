/**
 * Partage d'un document ou d'un dossier avec un utilisateur OU un département
 * (RG16 / RG17). POST /api/documents/{id}/shares ou /api/folders/{id}/shares.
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
import { Input } from "@/components/ui/input";
import {
  AlertMessage,
  selectClassName,
} from "@/features/ged/components/ged-ui";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { fromDateTimeLocal } from "@/features/ged/utils/format";
import { relationOptions } from "@/features/ged/utils/relations";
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
  const [recipientType, setRecipientType] = useState<"user" | "department">(
    "user",
  );
  const [recipientId, setRecipientId] = useState("");
  const [accessLevel, setAccessLevel] = useState("view");
  // Sans date : le partage reste actif jusqu'à ce qu'on le retire.
  const [withExpiry, setWithExpiry] = useState(false);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresOn, setExpiresOn] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!recipientId) {
      setError(t("shareRecipientRequired"));
      return;
    }
    if (withExpiry && !expiresOn) {
      setError(t("shareExpiryRequired"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api(
        `/${target.type === "document" ? "documents" : "folders"}/${target.id}/shares`,
        {
          method: "POST",
          body: JSON.stringify({
            user_id: recipientType === "user" ? Number(recipientId) : null,
            department_id:
              recipientType === "department" ? Number(recipientId) : null,
            access_level: accessLevel,
            // Le partage s'arrête à la fin du jour choisi (heure locale)
            expires_at:
              withExpiry && expiresOn
                ? fromDateTimeLocal(`${expiresOn}T23:59`)
                : null,
          }),
        },
      );
      onShared?.();
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const options = relationOptions(
    lookups,
    recipientType === "user" ? "users" : "departments",
  );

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
          <AlertMessage>{error}</AlertMessage>
          <Field>
            <FieldLabel>{t("recipientType")}</FieldLabel>
            <div className="flex gap-4 text-sm text-gray-700 dark:text-gray-300">
              {(["user", "department"] as const).map((type) => (
                <label
                  key={type}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <input
                    type="radio"
                    name="recipient-type"
                    checked={recipientType === type}
                    onChange={() => {
                      setRecipientType(type);
                      setRecipientId("");
                    }}
                    className="size-4 accent-brand-500"
                  />
                  {t(
                    type === "user" ? "fields.user_id" : "fields.department_id",
                  )}
                </label>
              ))}
            </div>
          </Field>
          <Field>
            <FieldLabel>{t("recipient")}</FieldLabel>
            <select
              value={recipientId}
              onChange={(event) => setRecipientId(event.target.value)}
              className={selectClassName}
            >
              <option value="">{t("choose")}</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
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
              <Input
                type="date"
                aria-label={t("fields.expires_at")}
                min={today}
                value={expiresOn}
                onChange={(event) => setExpiresOn(event.target.value)}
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
              {submitting ? t("saving") : t("share")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
