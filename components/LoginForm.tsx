"use client";

/**
 * LoginForm — Login + Register with social login, remember me, validation.
 *
 * Reads config.exampleEmail / examplePassword for demo auto-fill.
 * Supports password show/hide toggle, field-level validation, and social login buttons.
 */

import { useClientValue } from "@/hooks/useClientValue";
import config from "@/app/config";
import { apiClient } from "@/utils/api/client";
import { clearTokens, setTokens } from "@/utils/auth/jwt";
import { selectFamily } from "@/utils/family/selection";
import { AnimatePresence, motion } from "framer-motion";
import {
  Envelope,
  Eye,
  EyeSlash,
  LockKey,
  GoogleLogo,
  FacebookLogo,
  UserPlus,
  CheckCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useCallback } from "react";

type FieldErrorKey =
  | "emailRequired"
  | "emailInvalid"
  | "passwordRequired"
  | "passwordTooShort"
  | "confirmRequired"
  | "passwordMismatch"
  | "fullNameRequired";

// ─── Validation helpers ─────────────────────────────────────────────────

function validateEmail(email: string): FieldErrorKey | null {
  if (!email.trim()) return "emailRequired";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "emailInvalid";
  return null;
}

function validatePassword(password: string): FieldErrorKey | null {
  if (!password) return "passwordRequired";
  if (password.length < 8) return "passwordTooShort";
  return null;
}

function validateConfirmPassword(password: string, confirm: string): FieldErrorKey | null {
  if (!confirm) return "confirmRequired";
  if (password !== confirm) return "passwordMismatch";
  return null;
}

// ─── Types ───────────────────────────────────────────────────────────────

export interface LoginFormProps {
  /** Called after successful login/register (default: redirect to /dashboard) */
  onSuccess?: () => void;
  /** From a join link: registering accepts it, signing in goes back to it */
  invitationToken?: string;
  /** False when the operator has closed registration */
  canRegister?: boolean;
  /** Why a Google or Facebook sign-in failed */
  socialError?: string;
}

// ─── Social login config (placeholder — add env vars to activate) ─────

interface SocialProvider {
  id: "google" | "facebook";
  label: string;
  icon: React.ReactNode;
}

// ─── Password strength meter ─────────────────────────────────────────────

function PasswordStrength({ password }: { password: string }) {
  const t = useTranslations("auth");
  if (!password) return null;

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const level = score <= 2 ? "weak" : score <= 4 ? "medium" : "strong";
  const colors = {
    weak: "bg-rose-400 dark:bg-rose-500",
    medium: "bg-amber-400 dark:bg-amber-500",
    strong: "bg-emerald-400 dark:bg-emerald-500",
  };
  const pct = Math.min(100, (score / 6) * 100);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="mt-2 overflow-hidden"
    >
      <div className="h-1.5 w-full bg-stone-200 dark:bg-stone-600 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3 }}
          className={`h-full rounded-full ${colors[level]}`}
        />
      </div>
      <p className={`mt-1 text-xs font-semibold tracking-wide ${
        level === "weak" ? "text-rose-600 dark:text-rose-400" :
        level === "medium" ? "text-amber-600 dark:text-amber-400" :
        "text-emerald-600 dark:text-emerald-400"
      }`}>
        {t(`passwordStrength.${level}`)}
      </p>
    </motion.div>
  );
}

// ─── Step indicator ──────────────────────────────────────────────────────

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`h-2 rounded-full transition-all duration-500 ${
            i === current
              ? "w-8 bg-teal-500 dark:bg-teal-400"
              : i < current
              ? "w-2 bg-teal-300 dark:bg-teal-600"
              : "w-2 bg-stone-200 dark:bg-stone-600"
          }`}
        />
      ))}
    </div>
  );
}

// ─── LoginForm ───────────────────────────────────────────────────────────

const ERROR_KEYS: Record<string, string> = {
  AUTH_FAILED: "wrongCredentials",
  ACCOUNT_PENDING: "accountPending",
  ACCOUNT_PENDING_EMAIL_NOT_SENT: "inviteConfirmNotSent",
  ACCOUNT_PENDING_EMAIL_SENT: "inviteConfirmSent",
  ACCOUNT_DISABLED: "accountDisabled",
  ACCOUNT_INACTIVE: "accountDisabled",
  EMAIL_TAKEN: "emailTaken",
  RATE_LIMITED: "tooManyAttempts",
  REGISTRATION_CLOSED: "registrationClosed",
};

/** Why a Google or Facebook sign-in came back, from ?error= in the address. */
const SOCIAL_NOTICES: Record<string, string> = {
  disabled: "accountDisabled",
  link_first: "socialLinkFirst",
  no_email: "socialNoEmail",
  pending: "accountPending",
  registration_closed: "registrationClosed",
  social_denied: "socialDenied",
  invite_confirm_failed: "inviteConfirmFailed",
};

const onDemoHost = () => window.location.hostname === config.demoDomain;

export default function LoginForm({ onSuccess, invitationToken, canRegister = true, socialError }: LoginFormProps) {
  const t = useTranslations("auth");
  const errorText = (error: { code?: string; message?: string }, fallback: string) => {
    const key = ERROR_KEYS[error.code ?? ""];
    return key ? t(key) : fallback;
  };

  /** Where to go once signed in. `joined` is the family the invitation led to. */
  const proceed = (joined: unknown) => {
    if (typeof joined === "string") selectFamily(joined);
    setTimeout(() => {
      if (onSuccess) onSuccess();
      else if (invitationToken && !joined) window.location.href = `/join/${invitationToken}`;
      else window.location.href = joined ? "/dashboard/welcome" : "/dashboard";
    }, 800);
  };
  const [socialProviders, setSocialProviders] = useState<SocialProvider[]>([]);

  // Fetch social login availability
  useEffect(() => {
    fetch("/api/v1/settings/social/status")
      .then((r) => r.json())
      .then((data) => {
        const list: SocialProvider[] = [];
        if (data.google?.available) {
          list.push({
            id: "google",
            label: "Google",
            icon: <GoogleLogo weight="duotone" className="size-5" />,
          });
        }
        if (data.facebook?.available) {
          list.push({
            id: "facebook",
            label: "Facebook",
            icon: <FacebookLogo weight="duotone" className="size-5" />,
          });
        }
        setSocialProviders(list);
      })
      .catch(() => {}); // Fallback to empty (no social buttons)
  }, []);

  // ── Mode ──
  const [isLogin, setIsLogin] = useState(!invitationToken);
  const [step, setStep] = useState(0); // 0=account, 1=profile, 2=done
  const totalSteps = 3;

  // ── Fields ──
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // ── UI state ──
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const confirmed = socialError === "invite_confirmed";
  const [globalError, setGlobalError] = useState<string | null>(socialError && !confirmed ? t(SOCIAL_NOTICES[socialError] ?? "socialFailed") : null);
  const [successMessage, setSuccessMessage] = useState<string | null>(confirmed ? t("inviteConfirmed") : null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});

  // ── Demo auto-fill ──
  const isDemo = useClientValue(onDemoHost, false);
  const [demoFilled, setDemoFilled] = useState(false);
  if (isDemo && !demoFilled) {
    setDemoFilled(true);
    setRememberMe(false);
    if (config.exampleEmail && config.examplePassword) {
      setEmail(config.exampleEmail);
      setPassword(config.examplePassword);
    }
  }

  // ── Field-level validation on blur ──
  const validateFields = useCallback((): boolean => {
    const errors: Record<string, string | null> = {};
    errors.email = validateEmail(email);
    errors.password = validatePassword(password);
    if (!isLogin) {
      errors.confirmPassword = validateConfirmPassword(password, confirmPassword);
    }
    setFieldErrors(errors);
    return !Object.values(errors).some(Boolean);
  }, [email, password, confirmPassword, isLogin]);

  const handleBlur = useCallback((field: string) => {
    switch (field) {
      case "email":
        setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }));
        break;
      case "password":
        setFieldErrors((prev) => ({ ...prev, password: validatePassword(password) }));
        break;
      case "confirmPassword":
        if (!isLogin)
          setFieldErrors((prev) => ({
            ...prev,
            confirmPassword: validateConfirmPassword(password, confirmPassword),
          }));
        break;
    }
  }, [email, password, confirmPassword, isLogin]);

  // ── Submit ──
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateFields()) return;

    setLoading(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      if (isLogin) {
        // ── LOGIN ──
        const response = await apiClient.post("/api/v1/auth/login", {
          email: email.trim(),
          password,
          invitation_token: invitationToken,
        });

        if (response.error) {
          setGlobalError(errorText(response.error, t("loginError")));
        } else {
          const data = response.data as Record<string, unknown>;
          const token = (data.access_token || data.accessToken) as string;
          const refresh = (data.refresh_token || data.refreshToken) as string;
          setTokens(token, refresh, rememberMe);
          setSuccessMessage(t("loginSuccess"));
          proceed(data.family_id);
        }
      } else {
        // ── REGISTER (multi-step wizard) ──
        if (step === 0) {
          // Validate account step
          const eErr = validateEmail(email);
          const pErr = validatePassword(password);
          const cErr = validateConfirmPassword(password, confirmPassword);
          setFieldErrors({ email: eErr, password: pErr, confirmPassword: cErr });
          if (!eErr && !pErr && !cErr) {
            setStep(1);
          }
          setLoading(false);
          return;
        }

        if (step === 1) {
          // Profile info step — minimal validation
          if (!fullName.trim()) {
            setFieldErrors({ fullName: "fullNameRequired" });
            setLoading(false);
            return;
          }
          setStep(2);
          setLoading(false);
          return;
        }

        // Step 2 — submit registration
        const response = await apiClient.post("/api/v1/auth/register", {
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
          invitation_token: invitationToken,
        });

        if (response.error) {
          setGlobalError(errorText(response.error, t("unexpectedError")));
          setStep(1); // Go back to fix
        } else {
          const data = response.data as Record<string, unknown>;
          const regToken = (data.access_token || data.accessToken) as string | undefined;
          const regRefresh = (data.refresh_token || data.refreshToken) as string | undefined;

          if (regToken && regRefresh) {
            setTokens(regToken, regRefresh, rememberMe);
            setSuccessMessage(t("registerSuccess"));
            proceed(data.family_id);
          } else {
            // An invitation for one address holds once the mail sent there is opened.
            const mailed = data.email_confirmation;
            setSuccessMessage(t(mailed === "sent" ? "inviteConfirmSent" : mailed === "not_sent" ? "inviteConfirmNotSent" : "registrationPending"));
            setStep(0);
            setIsLogin(true);
            setConfirmPassword("");
            setPassword("");
          }
        }
      }
    } catch (err) {
      setGlobalError(t("unexpectedError"));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ── Social login handler ──
  const handleSocialLogin = (provider: SocialProvider) => {
    // Tokens of an earlier account would be used instead of the new ones.
    clearTokens();
    window.location.assign(`/api/v1/auth/social?${new URLSearchParams({ provider: provider.id, ...(invitationToken ? { invitation: invitationToken } : {}) })}`);
  };

  // ── Toggle mode ──
  const toggleMode = () => {
    setIsLogin(!isLogin);
    setStep(0);
    setGlobalError(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const inputClass = (field: string) =>
    `bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] outline-none transition-all duration-200 pl-11 pr-4 py-3.5 ${
      fieldErrors[field]
        ? "border-rose-300 dark:border-rose-600 focus:border-rose-500 focus:ring-rose-500"
        : "border-stone-200/80 dark:border-stone-600 focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600"
    }`;

  const reEnterLabelClass =
    "block text-[13px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5 ml-1";

  return (
    <div className="w-full">
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {/* ── Multi-step wizard indicator (register mode) ── */}
        {!isLogin && <StepIndicator current={step} total={totalSteps} />}

        <div className="space-y-4">
          {/* ── Email ── */}
          <div>
            <label htmlFor="email-address" className={reEnterLabelClass}>
              Email <span className="text-rose-500">*</span>
            </label>
            <div className="relative flex items-center group">
              <Envelope
                weight="duotone"
                className={`absolute left-3.5 size-5 transition-colors ${
                  fieldErrors.email
                    ? "text-rose-400"
                    : "text-stone-500 dark:text-stone-400 group-focus-within:text-teal-500"
                }`}
              />
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={loading}
                className={inputClass("email")}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => handleBlur("email")}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-[12px] text-rose-600 dark:text-rose-400 font-medium ml-1">
                {t(fieldErrors.email)}
              </p>
            )}
          </div>

          {/* ── Password ── */}
          <div>
            <label htmlFor="password" className={reEnterLabelClass}>
              {t("password")} <span className="text-rose-500">*</span>
            </label>
            <div className="relative flex items-center group">
              <LockKey
                weight="duotone"
                className={`absolute left-3.5 size-5 transition-colors ${
                  fieldErrors.password
                    ? "text-rose-400"
                    : "text-stone-500 dark:text-stone-400 group-focus-within:text-teal-500"
                }`}
              />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                disabled={loading}
                className={`${inputClass("password")} pr-12`}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => handleBlur("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute right-3.5 p-1 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors"
                aria-label={showPassword ? t("hidePassword") : t("showPassword")}
              >
                {showPassword ? (
                  <EyeSlash weight="duotone" className="size-5" />
                ) : (
                  <Eye weight="duotone" className="size-5" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-[12px] text-rose-600 dark:text-rose-400 font-medium ml-1">
                {t(fieldErrors.password)}
              </p>
            )}

            {/* Password strength */}
            {!isLogin && step === 0 && (
              <PasswordStrength password={password} />
            )}
          </div>

          {/* ── Register wizard steps ── */}
          {!isLogin && (
            <AnimatePresence mode="wait">
              {/* Step 0: Confirm password */}
              {step === 0 && (
                <motion.div
                  key="step-0"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                >
                  <label htmlFor="confirmPassword" className={reEnterLabelClass}>
                    {t("confirmPassword")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center group">
                    <LockKey
                      weight="duotone"
                      className={`absolute left-3.5 size-5 transition-colors ${
                        fieldErrors.confirmPassword
                          ? "text-rose-400"
                          : "text-stone-500 dark:text-stone-400 group-focus-within:text-teal-500"
                      }`}
                    />
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      disabled={loading}
                      className={`${inputClass("confirmPassword")} pr-12`}
                      placeholder={t("confirmPasswordPlaceholder")}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onBlur={() => handleBlur("confirmPassword")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      tabIndex={-1}
                      className="absolute right-3.5 p-1 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors"
                      aria-label={showConfirmPassword ? t("hidePassword") : t("showPassword")}
                    >
                      {showConfirmPassword ? (
                        <EyeSlash weight="duotone" className="size-5" />
                      ) : (
                        <Eye weight="duotone" className="size-5" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-[12px] text-rose-600 dark:text-rose-400 font-medium ml-1">
                      {t(fieldErrors.confirmPassword)}
                    </p>
                  )}
                </motion.div>
              )}

              {/* Step 1: Profile info */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="fullName" className={reEnterLabelClass}>
                      {t("fullName")} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center group">
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        required
                        disabled={loading}
                        className={`bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border border-stone-200/80 dark:border-stone-600 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] outline-none transition-all duration-200 px-4 py-3.5 focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600 ${
                          fieldErrors.fullName ? "border-rose-300 dark:border-rose-600" : ""
                        }`}
                        placeholder={t("fullNamePlaceholder")}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    {fieldErrors.fullName && (
                      <p className="mt-1 text-[12px] text-rose-600 dark:text-rose-400 font-medium ml-1">
                        {t(fieldErrors.fullName)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="phone" className={reEnterLabelClass}>
                      {t("phone")}
                    </label>
                    <div className="relative flex items-center group">
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        disabled={loading}
                        className="bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border border-stone-200/80 dark:border-stone-600 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] outline-none transition-all duration-200 px-4 py-3.5 focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600"
                        placeholder="+84 123 456 789"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 2: Review & submit */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                  className="p-4 rounded-xl bg-teal-50/50 dark:bg-teal-900/20 border border-teal-100 dark:border-teal-800/50 space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle weight="duotone" className="size-5 text-teal-600 shrink-0 dark:text-teal-400" />
                    <div>
                      <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                        {t("fullName")}
                      </p>
                      <p className="text-sm text-stone-500 dark:text-stone-400">{fullName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle weight="duotone" className="size-5 text-teal-600 shrink-0 dark:text-teal-400" />
                    <div>
                      <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                        Email
                      </p>
                      <p className="text-sm text-stone-500 dark:text-stone-400">{email}</p>
                    </div>
                  </div>
                  {phone && (
                    <div className="flex items-center gap-3">
                      <CheckCircle weight="duotone" className="size-5 text-teal-600 shrink-0 dark:text-teal-400" />
                      <div>
                        <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                          {t("phone")}
                        </p>
                        <p className="text-sm text-stone-500 dark:text-stone-400">{phone}</p>
                      </div>
                    </div>
                  )}
                  {!isLogin && (
                    <p className="pt-2 text-[12px] text-stone-500 dark:text-stone-500 italic">
                      {t("finishHint")}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>

        {/* ── Success message ── */}
        <AnimatePresence>
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -10, height: 0 }}
              className="flex items-center gap-2 text-teal-700 dark:text-teal-300 text-[13px] text-center bg-teal-50 dark:bg-teal-900/30 p-3 rounded-xl border border-teal-100/50 dark:border-teal-800/50 font-medium"
            >
              <CheckCircle weight="duotone" className="size-4 shrink-0" />
              {successMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Error message ── */}
        <AnimatePresence>
          {globalError && (
            <motion.div
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -10, height: 0 }}
              className="flex items-center gap-2 text-rose-700 dark:text-rose-300 text-[13px] bg-rose-50 dark:bg-rose-900/30 p-3 rounded-xl border border-rose-100/50 dark:border-rose-800/50 font-medium"
            >
              <WarningCircle weight="duotone" className="size-4 shrink-0" />
              {globalError}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Remember me (login only) ── */}
        {isLogin && (
          <label className="flex items-center gap-2.5 cursor-pointer group select-none">
            <div className="relative">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="peer sr-only"
              />
              <div className="size-5 rounded-md border-2 border-stone-300 dark:border-stone-500 bg-white dark:bg-stone-700 peer-checked:border-teal-500 peer-checked:bg-teal-500 dark:peer-checked:bg-teal-500 transition-all duration-200 group-hover:border-stone-400 dark:group-hover:border-stone-400" />
              <CheckCircle
                weight="fill"
                className="absolute top-0 left-0 size-5 text-white opacity-0 peer-checked:opacity-100 transition-opacity duration-200 pointer-events-none"
              />
            </div>
            <span className="text-sm font-medium text-stone-600 dark:text-stone-300 group-hover:text-stone-800 dark:group-hover:text-stone-200 transition-colors">
              {t("rememberMe")}
            </span>
          </label>
        )}

        {/* ── Submit button ── */}
        <div className="flex flex-col gap-3 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="group relative w-full flex justify-center items-center gap-2 py-4 px-4 text-[15px] font-bold rounded-xl text-white bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 border border-teal-700 dark:border-teal-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-600 dark:focus:ring-teal-400 disabled:opacity-70 disabled:cursor-wait transition-all duration-300 shadow-xl shadow-teal-600/10 hover:shadow-2xl hover:shadow-teal-600/20 hover:-translate-y-0.5"
          >
            {loading ? (
              <span className="flex items-center gap-2.5">
                <svg className="animate-spin -ml-1 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                {t("processing")}
              </span>
            ) : (
              <>
                {isLogin
                  ? t("loginButton")
                  : step < 2
                  ? t("nextStep")
                  : t("finishStep")}
                {!isLogin && step < 2 && <UserPlus weight="duotone" className="size-4 ml-1" />}
              </>
            )}
          </button>

          {/* ── Forgot password link (login only) ── */}
          {isLogin && (
            <a
              href="/forgot-password"
              className="text-center text-[13px] font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
            >
              {t("forgotPassword")}
            </a>
          )}

          {/* ── Divider & Social login buttons ── */}
          {socialProviders.length > 0 && (
            <>
              <div className="relative flex items-center py-1 opacity-60">
                <div className="grow border-t border-stone-200 dark:border-stone-600"></div>
                <span className="shrink-0 mx-4 text-stone-500 dark:text-stone-500 text-xs uppercase tracking-wider font-bold">
                  {t("or")}
                </span>
                <div className="grow border-t border-stone-200 dark:border-stone-600"></div>
              </div>

              <div className={`grid gap-3 ${socialProviders.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                {socialProviders.map((provider) => (
                  <SocialButton
                    key={provider.id}
                    provider={provider}
                    onClick={() => handleSocialLogin(provider)}
                    loading={loading}
                  />
                ))}
              </div>
            </>
          )}

          {/* ── Toggle login/register ── */}
          {isLogin && !canRegister ? (
            <p className="text-center text-sm text-stone-600 dark:text-stone-300">{t("registrationClosed")}</p>
          ) : (
          <button
            type="button"
            onClick={toggleMode}
            disabled={loading}
            className="w-full text-sm font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-white dark:bg-stone-700 hover:bg-stone-50 dark:hover:bg-stone-600 border border-stone-200/80 dark:border-stone-600 py-3.5 rounded-xl shadow-[0_2px_8px_-3px_rgba(0,0,0,0.05)] focus:outline-none transition-all duration-200 disabled:opacity-50"
          >
            {isLogin ? t("switchToRegister") : t("switchToLogin")}
          </button>)}
        </div>
      </form>

      {/* ── Demo notice ── */}
      {isDemo && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200/60 dark:border-amber-700/60 rounded-xl"
        >
          <p className="text-[13px] font-semibold text-amber-800 dark:text-amber-200">
            {t("demoNotice")}
          </p>
        </motion.div>
      )}
    </div>
  );
}

// ─── Social Button ───────────────────────────────────────────────────────

function SocialButton({
  provider,
  onClick,
  loading,
}: {
  provider: SocialProvider;
  onClick: () => void;
  loading: boolean;
}) {
  const t = useTranslations("auth");
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="flex items-center justify-center gap-2.5 py-3 px-4 text-sm font-semibold rounded-xl border bg-white dark:bg-stone-700 border-stone-200/80 dark:border-stone-600 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-600 hover:shadow-md transition-all duration-200 disabled:opacity-50"
      title={t("loginWith", { provider: provider.label })}
    >
      {provider.icon}
      <span>{provider.label}</span>
    </button>
  );
}
