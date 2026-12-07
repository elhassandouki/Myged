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
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!recipientId) {
      setError(t("shareRecipientRequired"));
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
            expires_at: fromDateTimeLocal(expiresAt),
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
          <Field>
            <FieldLabel>{t("fields.expires_at")}</FieldLabel>
            <Input
              type="datetime-local"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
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
