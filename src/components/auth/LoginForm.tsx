"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/providers/LanguageProvider";
import { IconEye, IconEyeOff } from "@/components/ui/Icons";
import Logo from "@/components/ui/Logo";
import LoginCaptcha, {
  generateCaptchaCode,
  verifyCaptchaCode,
} from "@/components/auth/LoginCaptcha";
import { ROUTES } from "@/config/routes";
import {
  EMAIL_REGEX,
  getSafeRedirectPath,
  hasControlChars,
  isInsecureAuthContext,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  navigateWithFullReload,
  normalizeEmail,
} from "@/lib/security";
import { useAuth } from "@/providers/AuthProvider";
import { INVALID_CREDENTIALS_ERROR } from "@/services/auth";

interface FieldErrors {
  email?: string;
  password?: string;
  captcha?: string;
}

export default function LoginForm() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaCode, setCaptchaCode] = useState("");
  const [captchaInput, setCaptchaInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isInsecureHttp, setIsInsecureHttp] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const captchaInputRef = useRef<HTMLInputElement>(null);

  const safeRedirectTarget = getSafeRedirectPath(searchParams.get("next"), ROUTES.PORTAL);
  const isBusy = isSubmitting || isRedirecting;

  useEffect(() => {
    setIsInsecureHttp(isInsecureAuthContext());
    setCaptchaCode(generateCaptchaCode());
  }, []);

  // Hide revealed password whenever the user switches tabs or minimizes the browser.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setShowPassword(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Clear password and CAPTCHA state on unmount so credentials do not linger in memory.
  useEffect(() => {
    return () => {
      setPassword("");
      setCaptchaInput("");
      setShowPassword(false);
    };
  }, []);

  const validateEmail = (value: string): string | undefined => {
    const normalized = normalizeEmail(value);
    if (!normalized) {
      return t.login.errorEmailRequired;
    }
    if (normalized.length > MAX_EMAIL_LENGTH) {
      return t.login.errorEmailTooLong;
    }
    if (hasControlChars(normalized) || !EMAIL_REGEX.test(normalized)) {
      return t.login.errorEmailRequired;
    }
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value || value.trim().length === 0) {
      return t.login.errorPasswordRequired;
    }
    if (value.length > MAX_PASSWORD_LENGTH) {
      return t.login.errorPasswordTooLong;
    }
    if (hasControlChars(value)) {
      return t.login.errorPasswordRequired;
    }
    return undefined;
  };

  const validateCaptcha = (value: string): string | undefined => {
    if (!value || value.trim().length === 0) {
      return t.login.errorCaptchaRequired;
    }
    if (!verifyCaptchaCode(value, captchaCode)) {
      return t.login.errorCaptchaInvalid;
    }
    return undefined;
  };

  const resetCaptcha = () => {
    setCaptchaCode(generateCaptchaCode());
    setCaptchaInput("");
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setEmail(nextValue);
    if (authError) setAuthError(null);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: validateEmail(nextValue) }));
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setPassword(nextValue);
    if (authError) setAuthError(null);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: validatePassword(nextValue) }));
    }
  };

  const handleCaptchaChange = (nextValue: string) => {
    setCaptchaInput(nextValue);
    if (authError) setAuthError(null);
    if (fieldErrors.captcha) {
      setFieldErrors((prev) => ({ ...prev, captcha: undefined }));
    }
  };

  const handleRefreshCaptcha = () => {
    resetCaptcha();
    setFieldErrors((prev) => ({ ...prev, captcha: undefined }));
    if (authError) setAuthError(null);
    captchaInputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;

    // Immediately mask password on submit
    setShowPassword(false);

    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const captchaError = validateCaptcha(captchaInput);

    if (emailError || passwordError || captchaError) {
      setFieldErrors({ email: emailError, password: passwordError, captcha: captchaError });
      setAuthError(null);
      if (captchaError && captchaInput.trim().length > 0) {
        resetCaptcha();
      }
      if (emailError) {
        emailInputRef.current?.focus();
      } else if (passwordError) {
        passwordInputRef.current?.focus();
      } else {
        captchaInputRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setAuthError(null);
    setIsSubmitting(true);

    const submittedEmail = normalizeEmail(email);
    const submittedPassword = password;

    try {
      const result = await login(submittedEmail, submittedPassword);
      if (result.success) {
        setPassword("");
        setCaptchaInput("");
        setIsRedirecting(true);
        // Full reload so the portal's own CSP (which allows the GPS iframe) applies.
        navigateWithFullReload(safeRedirectTarget);
        return;
      }

      // Regenerate CAPTCHA after every failed login attempt to prevent replay/brute-force.
      resetCaptcha();

      // Anti-enumeration: never expose raw backend messages that distinguish
      // unknown accounts from wrong passwords.
      if (!result.error || result.error === INVALID_CREDENTIALS_ERROR) {
        setAuthError(t.login.errorInvalid);
      } else {
        setAuthError(t.login.errorGeneric);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const darkFieldClass =
    "field !min-h-[44px] !bg-white/[0.08] !border-white/[0.16] !text-white !text-sm placeholder:!text-white/45 focus:!border-sky focus:!ring-sky/20 aria-[invalid=true]:!border-red-400 aria-[invalid=true]:focus:!ring-red-400/20";

  return (
    <div className="w-full rounded-panel border border-white/[0.16] bg-navy-950/72 px-6 py-5 shadow-lift backdrop-blur-xl sm:px-8 sm:py-6">
      {/* Brand Logo & Heading */}
      <div className="flex flex-col items-center text-center">
        <Link
          href={ROUTES.HOME}
          aria-label="AWA Fleet Guards Home"
          className="inline-flex items-center transition-opacity hover:opacity-90"
        >
          <Logo tone="light" className="h-[46px] w-auto sm:h-[50px]" />
        </Link>

        <h1 className="mt-3 text-xl font-bold text-white sm:text-2xl">{t.login.title}</h1>
        <p className="mt-0.5 text-sm font-medium text-white/75">
          {t.login.subtitle}
        </p>
      </div>

      {/* Insecure HTTP Transport Warning */}
      {isInsecureHttp && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-sm font-medium text-amber-100"
        >
          {t.login.insecureConnection}
        </div>
      )}

      {/* Form */}
      <form
        noValidate
        onSubmit={handleSubmit}
        aria-label={t.login.subtitle}
        className="mt-4 space-y-3.5 sm:mt-5"
      >
        {/* Email Field */}
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-medium text-white/90 sm:text-sm"
          >
            {t.login.email}
          </label>
          <input
            ref={emailInputRef}
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={MAX_EMAIL_LENGTH}
            dir="ltr"
            required
            disabled={isBusy}
            value={email}
            onChange={handleEmailChange}
            onBlur={() => {
              if (email.length > 0) {
                setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }));
              }
            }}
            placeholder={t.login.emailPlaceholder}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
            className={darkFieldClass}
          />
          {fieldErrors.email && (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-red-300"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-medium text-white/90 sm:text-sm"
          >
            {t.login.password}
          </label>
          <div className="relative">
            <input
              ref={passwordInputRef}
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_PASSWORD_LENGTH}
              required
              disabled={isBusy}
              value={password}
              onChange={handlePasswordChange}
              placeholder={t.login.passwordPlaceholder}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
              className={`${darkFieldClass} pe-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isBusy}
              aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
              aria-pressed={showPassword}
              className="absolute end-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-50"
            >
              {showPassword ? (
                <IconEyeOff className="h-5 w-5" />
              ) : (
                <IconEye className="h-5 w-5" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p
              id="login-password-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-red-300"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Built-in Security CAPTCHA */}
        <LoginCaptcha
          code={captchaCode}
          value={captchaInput}
          error={fieldErrors.captcha}
          disabled={isBusy}
          label={t.login.captchaLabel}
          placeholder={t.login.captchaPlaceholder}
          refreshLabel={t.login.captchaRefresh}
          imageAlt={t.login.captchaImageAlt}
          inputClassName={darkFieldClass}
          inputRef={captchaInputRef}
          onChange={handleCaptchaChange}
          onRefresh={handleRefreshCaptcha}
        />

        {/* Generic Anti-Enumeration Error Banner */}
        {authError && (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-xl border border-danger/50 bg-danger/20 px-4 py-3 text-sm font-medium text-red-200"
          >
            {authError}
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isBusy}
          aria-busy={isBusy}
          className="btn-primary !min-h-[44px] mt-1 w-full shadow-lift active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75"
        >
          {isBusy ? (
            <>
              <svg
                className="h-5 w-5 animate-spin text-white"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-90"
                  fill="currentColor"
                  d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4Z"
                />
              </svg>
              <span>{t.login.submitting}</span>
            </>
          ) : (
            <span>{t.login.submit}</span>
          )}
        </button>
      </form>
    </div>
  );
}
