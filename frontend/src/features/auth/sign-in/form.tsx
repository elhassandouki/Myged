import { useAuth } from "@/features/auth/use-auth";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { createSignInSchema, type SignInFormData } from "./schema";

/**
 * Connexion rapide par rôle (comptes du jeu de démonstration, mot de passe
 * « password »). Affichée en développement (npm run dev). En production, elle
 * n'apparaît que si VITE_DEMO_LOGIN=true dans frontend/.env.
 */
const SHOW_DEMO =
  import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === "true";

const DEMO_ROLES = [
  {
    id: "admin",
    email: "admin@ged.test",
    initials: "AD",
    badge: "bg-[#EEF2FF] text-[#3538CD]",
  },
  {
    id: "archiviste",
    email: "archiviste@ged.test",
    initials: "AR",
    badge: "bg-[#ECFDF3] text-[#027A48]",
  },
  {
    id: "employe",
    email: "salma@ged.test",
    initials: "EM",
    badge: "bg-[#FFFAEB] text-[#B54708]",
  },
  {
    id: "lecteur",
    email: "karim@ged.test",
    initials: "LE",
    badge: "bg-[#F4F3FF] text-[#5925DC]",
  },
] as const;

type DemoRole = (typeof DEMO_ROLES)[number]["id"];

const inputClass =
  "h-12 w-full rounded-xl border border-gray-300 bg-white px-4 text-[15px] text-gray-900 placeholder:text-gray-400 focus:border-brand-500 focus:shadow-[0_0_0_4px_rgba(70,95,255,0.15)] focus:outline-hidden aria-invalid:border-red-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-500";

export default function SignInFormFields() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [role, setRole] = useState<DemoRole | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const t = useTranslations("auth");
  const signInSchema = createSignInSchema({
    emailRequired: t("emailRequired"),
    emailInvalid: t("emailInvalid"),
    passwordRequired: t("passwordRequired"),
  });

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      // Retour de « Mot de passe oublié » : l'adresse est déjà remplie
      email: (location.state as { email?: string } | null)?.email ?? "",
      password: "",
      keepLoggedIn: false,
    },
    mode: "onTouched",
  });

  const emailField = register("email", { onChange: () => setRole(null) });

  const pickRole = (id: DemoRole, email: string) => {
    setRole(id);
    setSubmitError(null);
    setValue("email", email, { shouldValidate: true, shouldDirty: true });
    setValue("password", "password", {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleFormSubmit = async (data: SignInFormData) => {
    setSubmitError(null);
    try {
      await login({
        email: data.email,
        password: data.password,
        remember: data.keepLoggedIn,
      });
      const from = (location.state as { from?: { pathname?: string } } | null)
        ?.from?.pathname;
      void navigate(from || "/", { replace: true });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t("signInError"));
    }
  };

  return (
    <>
      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        {(location.state as { passwordReset?: boolean } | null)
          ?.passwordReset && (
          <p
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-[13px] text-green-800 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300"
          >
            {t("passwordResetDone")}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <label
            htmlFor="signin-email"
            className="text-[15px] font-medium text-gray-700 dark:text-gray-300"
          >
            {t("email")}
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="username"
            placeholder={t("emailPlaceholder")}
            aria-invalid={errors.email ? "true" : undefined}
            className={inputClass}
            {...emailField}
          />
          {errors.email && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="signin-password"
              className="text-[15px] font-medium text-gray-700 dark:text-gray-300"
            >
              {t("password")}
            </label>
            <Link
              to="/forgot-password"
              onClick={(event) => {
                // L'adresse déjà saisie est reprise sur la page suivante
                event.preventDefault();
                void navigate("/forgot-password", {
                  state: { email: getValues("email") },
                });
              }}
              className="text-[13px] font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
            >
              {t("forgotPassword")}
            </Link>
          </div>
          <div className="relative">
            <input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder={t("passwordPlaceholder")}
              aria-invalid={errors.password ? "true" : undefined}
              className={cn(inputClass, "pe-12")}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={t(showPassword ? "hidePassword" : "showPassword")}
              className="absolute end-1 top-1 flex size-10 items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              {showPassword ? (
                <EyeIcon className="size-5" />
              ) : (
                <EyeCloseIcon className="size-5" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {errors.password.message}
            </p>
          )}
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-gray-600 dark:text-gray-400">
          <input
            type="checkbox"
            className="size-4.5 accent-brand-500"
            {...register("keepLoggedIn")}
          />
          {t("keepLoggedIn")}
        </label>

        {submitError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-12.5 rounded-xl bg-brand-500 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgba(70,95,255,0.6)] transition-colors hover:bg-brand-600 disabled:cursor-wait disabled:opacity-70"
        >
          {isSubmitting ? t("submitting") : t("submit")}
        </button>
      </form>

      {SHOW_DEMO && (
        <>
          <span
            aria-hidden="true"
            className="h-px w-full bg-gray-200 dark:bg-gray-800"
          />
          <div
            role="group"
            aria-label={t("demoGroup")}
            className="grid grid-cols-1 gap-2.5 min-[440px]:grid-cols-2"
          >
            {DEMO_ROLES.map((demo) => {
              const active = role === demo.id;
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => pickRole(demo.id, demo.email)}
                  aria-pressed={active}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start transition-colors",
                    active
                      ? "border-2 border-brand-500 bg-[#F0F4FF] dark:bg-brand-500/10"
                      : "border border-gray-200 bg-white hover:border-[#9CB9FF] hover:bg-[#F5F8FF] dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-500/50 dark:hover:bg-white/3",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8.5 shrink-0 items-center justify-center rounded-[10px] text-[13px] font-bold",
                      demo.badge,
                    )}
                  >
                    {demo.initials}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                      {t(`demoRoles.${demo.id}.label`)}
                    </span>
                    <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                      {t(`demoRoles.${demo.id}.hint`)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
