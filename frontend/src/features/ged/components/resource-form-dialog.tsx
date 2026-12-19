/**
 * Formulaire générique (création / modification) d'une ressource GED.
 * Les champs sont décrits dans resource-data.ts ; les listes déroulantes sont
 * alimentées par /api/lookups ; les erreurs de validation Laravel (422) sont
 * affichées sous les champs concernés.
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  AlertMessage,
  selectClassName,
  textareaClassName,
} from "@/features/ged/components/ged-ui";
import DocumentPicker from "@/features/ged/components/document-picker";
import TagPicker from "@/features/ged/components/tag-picker";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { relationLabel, relationOptions } from "@/features/ged/utils/relations";
import DatePicker from "@/features/ged/components/date-picker";
import { checkUpload, uploadRules } from "@/features/ged/utils/upload";
import { formatBytes, toDateInput } from "@/features/ged/utils/format";
import { useTranslations } from "@/i18n";
import { ApiError, errorMessage } from "@/services/api-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { z } from "zod";
import type { FormRecordValues } from "../resource-api";
import type {
  FieldDefinition,
  ResourceDefinition,
  ResourceRecord,
} from "../resource-data";

type FormValues = Record<string, string>;

function toFormValues(
  record: ResourceRecord,
  fields: FieldDefinition[],
): FormValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = record[field.key];
      if (field.kind === "boolean")
        return [field.key, value ? "true" : "false"];
      if (field.kind === "tags")
        return [field.key, Array.isArray(value) ? value.join(",") : ""];
      if (field.kind === "datetime-local")
        return [field.key, toDateInput(value)];
      if (field.kind === "date") return [field.key, toDateInput(value)];
      if (field.kind === "password" || field.kind === "file")
        return [field.key, ""];
      return [
        field.key,
        value === null || value === undefined
          ? ""
          : String(value as string | number),
      ];
    }),
  );
}

function toRecordValues(
  values: FormValues,
  fields: FieldDefinition[],
): FormRecordValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.key] ?? "";
      if (field.kind === "boolean") return [field.key, value === "true"];
      if (
        field.kind === "number" ||
        field.kind === "relation" ||
        field.kind === "documentSearch"
      )
        return [field.key, value === "" ? null : Number(value)];
      if (field.kind === "tags")
        return [field.key, value.split(",").filter(Boolean).map(Number)];
      return [field.key, value === "" ? null : value];
    }),
  );
}

export interface ResourceFormDialogProps {
  definition: ResourceDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: ResourceRecord | null;
  /** Valeurs pré-remplies à la création (ex. dossier parent courant). */
  initialValues?: Record<string, string>;
  onSubmit: (values: FormRecordValues, file: File | null) => Promise<void>;
  /** Contrôles supplémentaires propres à une ressource. */
  validate?: (
    values: FormValues,
    file: File | null,
  ) => { field: string; message: string } | null;
  footerNote?: ReactNode;
}

export default function ResourceFormDialog({
  definition,
  open,
  onOpenChange,
  editing,
  initialValues,
  onSubmit,
  validate,
  footerNote,
}: ResourceFormDialogProps) {
  const t = useTranslations("ged");
  const { lookups } = useLookups();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState("");

  const fields = useMemo(
    () =>
      definition.fields.filter((field) =>
        editing ? !field.createOnly : !field.editOnly,
      ),
    [definition.fields, editing],
  );

  const validationSchema = useMemo(
    () =>
      z.object(
        Object.fromEntries(
          fields.map((field) => [
            field.key,
            field.kind === "number"
              ? (field.required
                  ? z.string().regex(/^\d+$/, t("validationNumber"))
                  : z.string().regex(/^\d*$/, t("validationNumber"))
                ).refine(
                  (value) =>
                    !value ||
                    field.min === undefined ||
                    Number(value) >= field.min,
                  t("validationMin", { min: field.min ?? 0 }),
                )
              : field.required && field.kind !== "file"
                ? z.string().trim().min(1, t("required"))
                : z.string(),
          ]),
        ),
      ),
    [fields, t],
  );

  const emptyValues = useMemo(
    () =>
      Object.fromEntries(
        fields.map((field) => [
          field.key,
          field.defaultValue ?? (field.kind === "boolean" ? "false" : ""),
        ]),
      ),
    [fields],
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(validationSchema) as Resolver<FormValues>,
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (!open) return;
    setSelectedFile(null);
    setFormError("");
    reset(
      editing
        ? { ...emptyValues, ...toFormValues(editing, fields) }
        : { ...emptyValues, ...initialValues },
    );
  }, [open, editing, emptyValues, fields, initialValues, reset]);

  const submit = async (values: FormValues) => {
    setFormError("");
    const fileField = fields.find((field) => field.kind === "file");
    if (fileField?.required && !selectedFile && !editing) {
      setError(fileField.key, { message: t("required") });
      return;
    }
    if (definition.key === "documents" && !editing && !selectedFile) {
      setError("file", { message: t("required") });
      return;
    }
    const custom = validate?.(values, selectedFile);
    if (custom) {
      setError(custom.field, { message: custom.message });
      return;
    }
    try {
      await onSubmit(toRecordValues(values, fields), selectedFile);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length) {
        let mapped = false;
        for (const [key, messages] of Object.entries(error.errors)) {
          const fieldKey =
            key === "tags" || key.startsWith("tags.")
              ? "tag_ids"
              : key.split(".")[0];
          if (fields.some((field) => field.key === fieldKey)) {
            setError(fieldKey, { message: messages[0] });
            mapped = true;
          }
        }
        if (!mapped) setFormError(error.message);
      } else {
        setFormError(errorMessage(error));
      }
    }
  };

  const selectedTags = (watch("tag_ids") ?? "").split(",").filter(Boolean);
  const resourceLabel = t(`resources.${definition.key}.singular`);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="pe-10">
          <DialogTitle>
            {editing
              ? t("editResource", { resource: resourceLabel })
              : t("createResource", { resource: resourceLabel })}
          </DialogTitle>
          <DialogDescription>
            {t(`resources.${definition.key}.description`)}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          <AlertMessage>{formError}</AlertMessage>
          {fields.map((field) => {
            const error = errors[field.key];
            const options =
              field.relation && field.kind !== "tags"
                ? relationOptions(lookups, field.relation, {
                    excludeSelfAndDescendantsOf:
                      editing && field.relation === definition.key
                        ? editing
                        : undefined,
                  })
                : [];
            return (
              <Field key={field.key} data-invalid={Boolean(error)}>
                <FieldLabel>
                  {t(`fields.${field.key}`)}
                  {field.required && <span className="text-red-500"> *</span>}
                </FieldLabel>
                {field.kind === "textarea" ? (
                  <textarea
                    {...register(field.key)}
                    rows={3}
                    aria-invalid={Boolean(error)}
                    className={textareaClassName}
                  />
                ) : field.kind === "relation" ? (
                  <select
                    {...register(field.key)}
                    aria-invalid={Boolean(error)}
                    className={selectClassName}
                  >
                    <option value="">
                      {field.required ? t("choose") : t("none")}
                    </option>
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.kind === "select" ? (
                  <select
                    {...register(field.key)}
                    aria-invalid={Boolean(error)}
                    className={selectClassName}
                  >
                    {!field.required && <option value="">{t("none")}</option>}
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {t(`values.${field.key}.${option}`)}
                      </option>
                    ))}
                  </select>
                ) : field.kind === "boolean" ? (
                  <select {...register(field.key)} className={selectClassName}>
                    <option value="true">{t("yes")}</option>
                    <option value="false">{t("no")}</option>
                  </select>
                ) : field.kind === "tags" ? (
                  <TagPicker
                    selected={selectedTags}
                    onChange={(ids) =>
                      setValue(field.key, ids.join(","), { shouldDirty: true })
                    }
                  />
                ) : field.kind === "documentSearch" ? (
                  <DocumentPicker
                    value={watch(field.key) ?? ""}
                    source={field.source ?? "request"}
                    initialLabel={
                      watch(field.key)
                        ? relationLabel(lookups, "documents", watch(field.key))
                        : undefined
                    }
                    invalid={Boolean(error)}
                    onChange={(id) =>
                      setValue(field.key, id, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                ) : field.kind === "file" ? (
                  <>
                    <Input
                      type="file"
                      accept={uploadRules(lookups).accept}
                      aria-invalid={Boolean(error)}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        const problem = file
                          ? checkUpload(file, lookups)
                          : null;
                        if (problem) {
                          event.target.value = "";
                          setSelectedFile(null);
                          setValue(field.key, "");
                          setError(field.key, {
                            message:
                              problem.kind === "size"
                                ? t("uploadCheck.tooLarge", problem)
                                : t("uploadCheck.badType", problem),
                          });
                          return;
                        }
                        setSelectedFile(file);
                        setValue(field.key, file?.name ?? "", {
                          shouldValidate: true,
                        });
                      }}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {t("uploadCheck.limits", {
                        max: formatBytes(uploadRules(lookups).maxBytes),
                      })}
                    </p>
                  </>
                ) : field.kind === "date" || field.kind === "datetime-local" ? (
                  <DatePicker
                    value={(watch(field.key) ?? "").slice(0, 10)}
                    minToday={field.future}
                    invalid={Boolean(error)}
                    onChange={(date) =>
                      setValue(field.key, date, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                ) : field.kind === "number" ? (
                  <Input
                    type="number"
                    min={field.min ?? 0}
                    {...register(field.key)}
                    aria-invalid={Boolean(error)}
                  />
                ) : (
                  <Input
                    type={field.kind}
                    autoComplete={
                      field.kind === "password" ? "new-password" : undefined
                    }
                    {...register(field.key)}
                    aria-invalid={Boolean(error)}
                  />
                )}
                {field.hint && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t(`hints.${field.hint}${editing ? "Edit" : ""}`, {
                      defaultValue: t(`hints.${field.hint}`),
                    })}
                  </p>
                )}
                <FieldError errors={[error]} />
              </Field>
            );
          })}
          {footerNote}
          <DialogFooter className="mx-0 mb-0 p-0 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t("saving") : editing ? t("save") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
