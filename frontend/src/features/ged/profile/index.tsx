/**
 * Mon profil : informations personnelles, avatar et mot de passe.
 * POST /api/me (multipart) et PUT /api/me/password.
 * (Remplace sur /profile la page de profil fictive du template, conservée sur /template/profile.)
 */
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { AuthResponse } from "@/features/auth/auth-context";
import { useAuth } from "@/features/auth/use-auth";
import { AlertMessage, SectionCard } from "@/features/ged/components/ged-ui";
import { avatarUrl } from "@/features/ged/utils/avatar";
import { formatDateTime } from "@/features/ged/utils/format";
import { useTranslations } from "@/i18n";
import { api, ApiError, errorMessage, toFormData } from "@/services/api-client";
import { useState, type FormEvent } from "react";
import UploadField from "@/features/ged/components/upload-field";

export default function GedProfilePage() {
  const t = useTranslations("ged.profile");
  const tUsers = useTranslations("organization.users");
  const { user, setFromResponse } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>(
    {},
  );
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>(
    {},
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const fieldErrors = (err: unknown): Record<string, string> =>
    err instanceof ApiError
      ? Object.fromEntries(
          Object.entries(err.errors).map(([key, messages]) => [
            key,
            messages[0],
          ]),
        )
      : {};

  const saveProfile = async (event: FormEvent, removeAvatar = false) => {
    event.preventDefault();
    setSaving(true);
    setProfileErrors({});
    try {
      const result = await api<AuthResponse>("/me", {
        method: "POST",
        body: toFormData({
          name,
          email,
          phone: phone || null,
          avatar,
          remove_avatar: removeAvatar || undefined,
        }),
      });
      setFromResponse(result);
      setAvatar(null);
      setNotice(t("profileSaved"));
      setError("");
    } catch (err) {
      setProfileErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordErrors({});
    try {
      await api<void>("/me/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: currentPassword,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });
      setCurrentPassword("");
      setPassword("");
      setPasswordConfirmation("");
      setNotice(t("passwordSaved"));
      setError("");
    } catch (err) {
      setPasswordErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  const roleLabel = (role: string) =>
    ["admin", "archiviste", "employe", "lecteur"].includes(role)
      ? tUsers(`roles.${role}`)
      : role;

  return (
    <div>
      <PageMeta title={t("title")} description={t("description")} />
      <PageBreadcrumb pageTitle={t("title")} />
      <AlertMessage onClose={() => setError("")}>{error}</AlertMessage>
      <AlertMessage tone="success" onClose={() => setNotice("")}>
        {notice}
      </AlertMessage>

      <section className="mb-6 flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center dark:border-gray-800 dark:bg-white/[0.03]">
        <img
          src={avatarUrl(user.avatar_path)}
          alt={user.name}
          className="size-20 rounded-full border border-gray-200 object-cover dark:border-gray-800"
        />
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {user.name}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {user.email}
            {user.department ? ` · ${user.department.name}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {user.roles.map((role) => (
              <Badge key={role} variant="light" color="primary" size="sm">
                {roleLabel(role)}
              </Badge>
            ))}
            <Badge variant="light" color="gray" size="sm">
              {t("permissionsCount", { count: user.permissions.length })}
            </Badge>
          </div>
        </div>
        {user.last_login_at && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("lastLogin")}: {formatDateTime(user.last_login_at)}
          </p>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard
          title={t("personalInfo")}
          description={t("personalInfoDescription")}
        >
          <form
            onSubmit={(event) => void saveProfile(event)}
            className="space-y-4 p-5"
            noValidate
          >
            <Field data-invalid={Boolean(profileErrors.name)}>
              <FieldLabel>{tUsers("name")}</FieldLabel>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <FieldError
                errors={[
                  profileErrors.name
                    ? { message: profileErrors.name }
                    : undefined,
                ]}
              />
            </Field>
            <Field data-invalid={Boolean(profileErrors.email)}>
              <FieldLabel>{tUsers("email")}</FieldLabel>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <FieldError
                errors={[
                  profileErrors.email
                    ? { message: profileErrors.email }
                    : undefined,
                ]}
              />
            </Field>
            <Field data-invalid={Boolean(profileErrors.phone)}>
              <FieldLabel>{tUsers("phone")}</FieldLabel>
              <Input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
              <FieldError
                errors={[
                  profileErrors.phone
                    ? { message: profileErrors.phone }
                    : undefined,
                ]}
              />
            </Field>
            <Field data-invalid={Boolean(profileErrors.avatar)}>
              <FieldLabel>{t("avatar")}</FieldLabel>
              <UploadField
                file={avatar}
                accept="image/*"
                invalid={Boolean(profileErrors.avatar)}
                hint="PNG, JPG"
                onSelect={(picked) => setAvatar(picked)}
              />
              <FieldError
                errors={[
                  profileErrors.avatar
                    ? { message: profileErrors.avatar }
                    : undefined,
                ]}
              />
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              {user.avatar_path && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={(event) => void saveProfile(event, true)}
                >
                  {t("removeAvatar")}
                </Button>
              )}
              <Button type="submit" disabled={saving}>
                {t("save")}
              </Button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          title={t("password")}
          description={t("passwordDescription")}
        >
          <form
            onSubmit={(event) => void savePassword(event)}
            className="space-y-4 p-5"
            noValidate
          >
            <Field data-invalid={Boolean(passwordErrors.current_password)}>
              <FieldLabel>{t("currentPassword")}</FieldLabel>
              <Input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <FieldError
                errors={[
                  passwordErrors.current_password
                    ? { message: passwordErrors.current_password }
                    : undefined,
                ]}
              />
            </Field>
            <Field data-invalid={Boolean(passwordErrors.password)}>
              <FieldLabel>{t("newPassword")}</FieldLabel>
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <FieldError
                errors={[
                  passwordErrors.password
                    ? { message: passwordErrors.password }
                    : undefined,
                ]}
              />
            </Field>
            <Field>
              <FieldLabel>{t("confirmPassword")}</FieldLabel>
              <Input
                type="password"
                autoComplete="new-password"
                value={passwordConfirmation}
                onChange={(event) =>
                  setPasswordConfirmation(event.target.value)
                }
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" disabled={!currentPassword || !password}>
                {t("changePassword")}
              </Button>
            </div>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
