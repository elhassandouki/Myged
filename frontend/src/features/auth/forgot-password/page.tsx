/**
 * MYGED : mot de passe oublié, même charte que la page de connexion.
 * 1. adresse e-mail → un code est envoyé ;
 * 2. saisie du code (en démonstration : 0000, affiché sur la page) ;
 * 3. nouveau mot de passe, puis retour à la connexion avec l'adresse remplie.
 */
import AuthLayout from "@/features/auth/auth-layout";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { api, ApiError } from "@/services/api-client";
import { cn } from "@/utils";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

type Step = "email" | "code" | "password";

interface ForgotResponse {
  expires_minutes: number;
  demo: boolean;
  demo_code: string | null;
}

const inputClass =
  "h-12 w-full rounded-xl border border-gray-300 bg-white px-4 text-[15px] text-gray-900 placeholder:text-gray-400 focus:border-brand-500 focus:shadow-[0_0_0_4px_rgba(70,95,255,0.15)] focus:outline-hidden aria-invalid:border-red-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-500";
const labelClass = "text-[15px] font-medium text-gray-700 dark:text-gray-300";
const buttonClass =
  "h-12.5 w-full rounded-xl bg-brand-500 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgba(70,95,255,0.6)] transition-colors hover:bg-brand-600 disabled:cursor-wait disabled:opacity-70";
const linkClass =
  "text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const t = useTranslations("auth.forgot");
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(
    (location.state as { email?: string } | null)?.email ?? "",
  );
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [info, setInfo] = useState<ForgotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const call = async <T,>(path: string, body: Record<string, string>) => {
    setBusy(true);
    setError(null);
    try {
      return await api<T>(path, {
        method: "POST",
        csrf: true,
        body: JSON.stringify(body),
      });
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : t("error"),
      );
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError(t("emailInvalid"));
      return;
    }
    const result = await call<ForgotResponse>("/password/forgot", {
      email: email.trim(),
    });
    if (result) {
      setInfo(result);
      setCode("");
      setNotice(step === "code" ? t("codeResent") : null);
      setStep("code");
    }
  };

  const verifyCode = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(code.trim())) {
      setError(t("codeInvalid"));
      return;
    }
    const result = await call<{ valid: boolean }>("/password/verify", {
      email: email.trim(),
      code: code.trim(),
    });
    if (result) {
      setNotice(null);
      setStep("password");
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      setError(t("passwordTooShort"));
      return;
    }
    if (password !== confirmation) {
      setError(t("passwordMismatch"));
      return;
    }
    const result = await call<{ message: string }>("/password/reset", {
      email: email.trim(),
      code: code.trim(),
      password,
      password_confirmation: confirmation,
    });
    if (result) {
      void navigate("/signin", {
        replace: true,
        state: { email: email.trim(), passwordReset: true },
      });
    }
  };

  const steps: Step[] = ["email", "code", "password"];
  const current = steps.indexOf(step);

  const heading = {
    email: t("emailHeading"),
    code: t("codeHeading"),
    password: t("passwordHeading"),
  }[step];
  const intro = {
    email: t("emailIntro"),
    code: t("codeIntro", {
      email: email.trim(),
      minutes: info?.expires_minutes ?? 15,
    }),
    password: t("passwordIntro"),
  }[step];

  return (
    <AuthLayout
      metaTitle={t("metaTitle")}
      metaDescription={t("emailIntro")}
      heading={heading}
      intro={intro}
    >
      <ol className="flex items-center gap-2" aria-label={t("progress")}>
        {steps.map((name, index) => (
          <li key={name} className="flex flex-1 items-center gap-2">
            <span
              aria-current={index === current ? "step" : undefined}
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                index < current
                  ? "bg-brand-500 text-white"
                  : index === current
                    ? "bg-brand-50 text-brand-600 ring-2 ring-brand-500 dark:bg-brand-500/15 dark:text-brand-300"
                    : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500",
              )}
            >
              {index < current ? "✓" : index + 1}
            </span>
            <span
              className={cn(
                "truncate text-xs",
                index === current
                  ? "font-medium text-gray-800 dark:text-white/90"
                  : "text-gray-500 dark:text-gray-400",
              )}
            >
              {t(`steps.${name}`)}
            </span>
            {index < steps.length - 1 && (
              <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
            )}
          </li>
        ))}
      </ol>

      {step === "email" && (
        <form
          onSubmit={(e) => void sendCode(e)}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="forgot-email" className={labelClass}>
              {t("email")}
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("emailPlaceholder")}
              aria-invalid={error ? "true" : undefined}
              className={inputClass}
            />
          </div>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? t("sending") : t("sendCode")}
          </button>
        </form>
      )}

      {step === "code" && (
        <form
          onSubmit={(e) => void verifyCode(e)}
          className="flex flex-col gap-4"
          noValidate
        >
          {info?.demo && info.demo_code && (
            <p className="rounded-xl border border-brand-100 bg-brand-50 px-3.5 py-2.5 text-[13px] text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300">
              {t("demoHint", { code: info.demo_code })}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="text-sm text-green-700 dark:text-green-400"
            >
              {notice}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <label htmlFor="forgot-code" className={labelClass}>
              {t("code")}
            </label>
            <input
              id="forgot-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              aria-invalid={error ? "true" : undefined}
              className={cn(
                inputClass,
                "text-center text-2xl font-semibold tracking-[0.5em]",
              )}
            />
          </div>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? t("checking") : t("verify")}
          </button>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              className={linkClass}
              onClick={() => {
                setStep("email");
                setError(null);
                setNotice(null);
              }}
            >
              {t("changeEmail")}
            </button>
            <button
              type="button"
              className={linkClass}
              disabled={busy}
              onClick={() => void sendCode()}
            >
              {t("resend")}
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form
          onSubmit={(e) => void savePassword(e)}
          className="flex flex-col gap-4"
          noValidate
        >
          <PasswordInput
            id="forgot-password"
            label={t("newPassword")}
            value={password}
            onChange={setPassword}
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
            toggleLabel={t(showPassword ? "hidePassword" : "showPassword")}
            autoFocus
          />
          <PasswordInput
            id="forgot-confirmation"
            label={t("confirmPassword")}
            value={confirmation}
            onChange={setConfirmation}
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
            toggleLabel={t(showPassword ? "hidePassword" : "showPassword")}
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("passwordRule")}
          </p>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? t("saving") : t("save")}
          </button>
        </form>
      )}

      <Link to="/signin" className={cn(linkClass, "self-center")}>
        ← {t("backToSignIn")}
      </Link>
    </AuthLayout>
  );
}

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
      {children}
    </p>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  visible,
  onToggle,
  toggleLabel,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  toggleLabel: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClass, "pe-12")}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          className="absolute end-1 top-1 flex size-10 items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          {visible ? (
            <EyeIcon className="size-5" />
          ) : (
            <EyeCloseIcon className="size-5" />
          )}
        </button>
      </div>
    </div>
  );
}
