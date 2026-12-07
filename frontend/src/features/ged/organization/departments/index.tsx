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
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { useCan } from "@/features/auth/use-can";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { useTranslations } from "@/i18n";
import {
  api,
  ApiError,
  errorMessage,
  type Paginated,
} from "@/services/api-client";
import { PencilIcon, PlusIcon, SearchIcon, TrashBinIcon } from "@/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { Department } from "../types";

type DepartmentForm = {
  name: string;
  code: string;
  description: string;
};

export default function DepartmentsPage() {
  const t = useTranslations("organization.departments");
  const can = useCan();
  const canManage = can("departments.manage");
  const { reload: reloadLookups } = useLookups();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [apiError, setApiError] = useState("");
  const departmentSchema = z.object({
    name: z.string().trim().min(2, t("validationName")),
    code: z
      .string()
      .trim()
      .min(2, t("validationCode"))
      .max(20, t("validationCode"))
      .regex(/^[A-Z0-9-]+$/, t("validationCode")),
    description: z.string().trim().max(2000, t("validationDescription")),
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DepartmentForm>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { name: "", code: "", description: "" },
  });

  useEffect(() => {
    let active = true;
    api<Paginated<Department>>("/departments")
      .then(({ data }) => {
        if (active) setDepartments(data);
      })
      .catch((error: unknown) => {
        if (active) setApiError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredDepartments = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return departments;
    return departments.filter((department) =>
      [department.name, department.code, department.description]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [departments, search]);

  const openCreate = () => {
    setEditing(null);
    reset({ name: "", code: "", description: "" });
    setDialogOpen(true);
  };

  const openEdit = (department: Department) => {
    setEditing(department);
    reset({
      name: department.name,
      code: department.code,
      description: department.description ?? "",
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: DepartmentForm) => {
    const duplicateCode = departments.some(
      (department) =>
        department.code.toLocaleLowerCase() ===
          values.code.toLocaleLowerCase() && department.id !== editing?.id,
    );
    if (duplicateCode) {
      setError("code", { message: t("duplicateCode") });
      return;
    }
    const duplicateName = departments.some(
      (department) =>
        department.name.toLocaleLowerCase() ===
          values.name.toLocaleLowerCase() && department.id !== editing?.id,
    );
    if (duplicateName) {
      setError("name", { message: t("duplicateName") });
      return;
    }

    try {
      const department = await api<Department>(
        `/departments${editing ? `/${editing.id}` : ""}`,
        { method: editing ? "PUT" : "POST", body: JSON.stringify(values) },
      );
      setDepartments((current) =>
        editing
          ? current.map((item) =>
              item.id === department.id ? department : item,
            )
          : [department, ...current],
      );
      setApiError("");
      setDialogOpen(false);
      await reloadLookups();
    } catch (error) {
      // Erreurs de validation Laravel (422) affichées sous les champs
      if (error instanceof ApiError && Object.keys(error.errors).length) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if (field === "name" || field === "code" || field === "description")
            setError(field, { message: messages[0] });
        }
      } else {
        setApiError(errorMessage(error));
      }
    }
  };

  const deleteDepartment = async (department: Department) => {
    if (!window.confirm(t("confirmDelete", { name: department.name }))) return;
    try {
      // Les clés étrangères (users, folders, documents : SET NULL ; shares : CASCADE)
      // sont gérées par la base de données.
      await api<void>(`/departments/${department.id}`, { method: "DELETE" });
      setDepartments((current) =>
        current.filter((item) => item.id !== department.id),
      );
      setApiError("");
      await reloadLookups();
    } catch (error) {
      setApiError(errorMessage(error));
    }
  };

  return (
    <div>
      <PageMeta title={t("title")} description={t("description")} />
      <PageBreadcrumb pageTitle={t("title")} />
      {apiError && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
        >
          {apiError}
        </p>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("title")}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("description")}
            </p>
          </div>
          {canManage && (
            <Button onClick={openCreate}>
              <PlusIcon />
              {t("add")}
            </Button>
          )}
        </div>

        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="relative w-full sm:max-w-sm">
            <SearchIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("search")}
              className="ps-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr>
                {["code", "name", "description", "actions"].map((key) => (
                  <th
                    key={key}
                    className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400"
                  >
                    {t(key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredDepartments.map((department) => (
                <tr key={department.id}>
                  <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                    {department.code}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                    {department.name}
                  </td>
                  <td className="max-w-sm px-5 py-4 text-sm text-gray-500 dark:text-gray-400">
                    {department.description || "—"}
                  </td>
                  <td className="px-5 py-4">
                    {canManage && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={t("edit")}
                          onClick={() => openEdit(department)}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={t("delete")}
                          onClick={() => void deleteDepartment(department)}
                        >
                          <TrashBinIcon className="text-red-500" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filteredDepartments.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                  >
                    {loading ? t("loading") : t("empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader className="pe-10">
            <DialogTitle>
              {editing ? t("editTitle") : t("createTitle")}
            </DialogTitle>
            <DialogDescription>{t("formDescription")}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel>{t("name")}</FieldLabel>
              <Input
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
              />
              <FieldError errors={[errors.name]} />
            </Field>
            <Field data-invalid={Boolean(errors.code)}>
              <FieldLabel>{t("code")}</FieldLabel>
              <Input
                {...register("code", {
                  onChange: (event) => {
                    event.target.value = event.target.value.toUpperCase();
                  },
                })}
                maxLength={20}
                aria-invalid={Boolean(errors.code)}
              />
              <FieldError errors={[errors.code]} />
            </Field>
            <Field data-invalid={Boolean(errors.description)}>
              <FieldLabel>{t("descriptionField")}</FieldLabel>
              <textarea
                {...register("description")}
                rows={3}
                className="w-full rounded-[10px] border border-gray-300 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
              <FieldError errors={[errors.description]} />
            </Field>
            <DialogFooter className="mx-0 mb-0 p-0 pt-2">
              <Button
                variant="outline"
                type="button"
                onClick={() => setDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {editing ? t("save") : t("create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
