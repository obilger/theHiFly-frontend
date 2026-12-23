import { isNativeMobileApp } from "@/lib/nativeBridge";
import { useState, useEffect, useId, useLayoutEffect } from "react";
import { Check, Eye, EyeOff, Loader2, MailCheck, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { authErrorKey } from "@/hooks/authMessages";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/i18n/LanguageContext";
import { useLocation } from "react-router-dom";
import { takePasswordResetToken } from "./passwordResetLocation";

const inputCls = "w-full h-12 rounded bg-background border border-border focus:border-[#2962ff] outline-none px-3 text-foreground placeholder:text-muted-foreground text-[17px]";
const tabCls = "flex-1 data-[state=active]:bg-transparent data-[state=active]:text-[#2962ff] data-[state=active]:shadow-none text-muted-foreground rounded-none border-b-2 border-transparent data-[state=active]:border-[#2962ff]";

const GoogleButton = ({ onClick, text }) => (
  <button type="button" onClick={onClick} data-testid="google-login-button" className="w-full h-12 rounded border border-border hover:bg-muted flex items-center justify-center gap-2 text-[17px] font-medium text-foreground">
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6C6.5 42.6 14.6 48 24 48z" />
    </svg>
    {text}
  </button>
);

export const AuthDialog = ({ open, onOpenChange, message, initialTab = "login", onSuccess, webChart = false }) => {
  const fieldsId = useId();
  const fieldLabel = (name, key) => webChart && (
    <label htmlFor={`${fieldsId}-${name}`} className="web-auth-label block pb-1 font-medium text-foreground">{t(key)}</label>
  );
  const { user, checkAuth, login, register, resendVerification, forgotPassword, resetPassword, loginWithGoogle, joinWaitlist, config } = useAuth();
  const location = useLocation();
  const { t, lang } = useTranslation();
  const [dialogTheme, setDialogTheme] = useState(() =>
    typeof window !== "undefined" && window.localStorage.getItem("app-theme") === "light" ? "light" : "dark"
  );
  useEffect(() => {
    if (open && typeof window !== "undefined") {
      setDialogTheme(window.localStorage.getItem("app-theme") === "light" ? "light" : "dark");
    }
  }, [open]);
  const [view, setView] = useState("auth"); // "auth" | "forgot" | "reset_sent" | "reset"
  const [tab, setTab] = useState(initialTab || "login");
  useEffect(() => { if (open && initialTab) setTab(initialTab); }, [open, initialTab]);

  // OAuth callbacks update the shared auth context asynchronously, including native WebView callbacks.
  // Close the dialog as soon as the authenticated session is available.
  useEffect(() => {
    if (!open || !user || (view === "reset" && !isNativeMobileApp())) return;
    onOpenChange(false);
    onSuccess?.(user);
  }, [open, user, onOpenChange, onSuccess, view]);
  const [form, setForm] = useState({ email: "", password: "", name: "" });
  const [waitlistFullName, setWaitlistFullName] = useState("");
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorKey, setError] = useState(null);
  const [pendingEmail, setPendingEmail] = useState(null);
  const [verificationDeliveryFailed, setVerificationDeliveryFailed] = useState(false);
  const [resending, setResending] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useLayoutEffect(() => {
    const token = takePasswordResetToken(window.location, window.history);
    if (token) {
      setResetToken(token);
      setView("reset");
      setError(null);
      if (onOpenChange) onOpenChange(true);
    }
  }, [location.key, onOpenChange]);

  const policy = config?.password_policy || {
    min_length: 8,
    require_uppercase: true,
    require_lowercase: true,
    require_digit: true,
    require_special: false,
  };

  const evalPassword = (pwd) => {
    const checks = [
      { key: "len", label: t("auth.atLeastMinChar", { min: policy.min_length }), pass: pwd.length >= policy.min_length, active: true },
      { key: "upper", label: t("auth.oneUppercase"), pass: /[A-Z]/.test(pwd), active: policy.require_uppercase },
      { key: "lower", label: t("auth.oneLowercase"), pass: /[a-z]/.test(pwd), active: policy.require_lowercase },
      { key: "digit", label: t("auth.oneDigit"), pass: /[0-9]/.test(pwd), active: policy.require_digit },
      { key: "special", label: t("auth.oneSpecial"), pass: /[^A-Za-z0-9]/.test(pwd), active: policy.require_special },
    ];
    const activeChecks = checks.filter((c) => c.active);
    const passedCount = activeChecks.filter((c) => c.pass).length;
    const allPassed = activeChecks.every((c) => c.pass);

    let level = { label: t("auth.veryWeak"), color: "#f23645", percent: 25 };
    if (pwd.length > 0) {
      const ratio = passedCount / (activeChecks.length || 1);
      if (ratio >= 1) level = { label: t("auth.strong"), color: "#089981", percent: 100 };
      else if (ratio >= 0.75) level = { label: t("auth.medium"), color: "#fcd535", percent: 75 };
      else if (ratio >= 0.5) level = { label: t("auth.weak"), color: "#ff9800", percent: 50 };
    }

    return { checks, activeChecks, passedCount, allPassed, level };
  };

  const pwdInfo = evalPassword(form.password);

  const resetPwdInfo = evalPassword(newPassword);

  const getPasswordComplexityErrorMessage = (info) => {
    const failedChecks = (info?.activeChecks || []).filter((c) => !c.pass);
    if (failedChecks.length > 0) {
      const requirements = failedChecks.map((c) => c.label).join(", ");
      return t("auth.passwordComplexityRequirements", { requirements });
    }
    return t("auth.passwordComplexityError");
  };

  const error = errorKey === "auth.passwordComplexityError"
    ? getPasswordComplexityErrorMessage(view === "reset" ? resetPwdInfo : pwdInfo)
    : errorKey && t(errorKey);

  const submit = async () => {
    setError(null);
    if (tab === "register" && config?.signup_enabled !== false && !pwdInfo.allPassed) {
      setError("auth.passwordComplexityError");
      return;
    }
    setBusy(true);
    try {
      if (tab === "login") {
        const u = await login(form.email.trim(), form.password);
        toast.success(t("auth.welcomeUser", { name: u.name }));
        onOpenChange(false);
        if (onSuccess) {
          onSuccess(u);
        }
      } else {
        const res = await register(form.email.trim(), form.password, form.name);
        if (res?.email_verification_required !== false) {
          setVerificationDeliveryFailed(res?.verification_email_sent === false);
          setPendingEmail(form.email.trim());
        } else {
          // A neutral registration response does not imply a new account.
          // Require an explicit sign-in instead of opening the paywall here.
          setForm(f => ({ ...f, password: "", name: "" }));
          setShowPassword(false);
          setView("registration_submitted");
        }
      }
    } catch (e) {
      const d = e?.response?.data?.detail;
      setError(authErrorKey(d));
      if (tab === "login" && typeof d === "string" && (d.includes("non confirmée") || d.toLowerCase().includes("unconfirmed"))) setPendingEmail(form.email.trim());
    }
    setBusy(false);
  };

  const handleJoinWaitlist = async (e) => {
    if (e) e.preventDefault();
    if (!form.email.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await joinWaitlist(form.email.trim(), waitlistFullName.trim() || null, lang);
      if (res?.status === "already_registered") {
        setError("auth.waitlistAlreadyRegistered");
      } else if (res?.status === "already_joined") {
        setError("auth.waitlistAlreadyJoined");
      } else {
        setWaitlistSuccess(true);
      }
    } catch (err) {
      setError(authErrorKey(err?.response?.data?.detail));
    }
    setBusy(false);
  };

  const handleForgotPasswordSubmit = async () => {
    if (!forgotEmail.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await forgotPassword(forgotEmail.trim());
      setView("reset_sent");
    } catch (e) {
      setError(authErrorKey(e?.response?.data?.detail));
    }
    setBusy(false);
  };

  const handleResetPasswordSubmit = async () => {
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("auth.passwordsDoNotMatch");
      return;
    }
    if (!resetPwdInfo.allPassed) {
      setError("auth.passwordComplexityError");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(resetToken, newPassword);
      // A completed reset revokes the target account sessions, including this browser.
      if (user && !isNativeMobileApp()) await checkAuth();
      toast.success(t("auth.passwordResetSuccess"));
      setResetToken("");
      setView("auth");
      setTab("login");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setError(authErrorKey(e?.response?.data?.detail));
    }
    setBusy(false);
  };

  const resend = async () => {
    setResending(true);
    try {
      await resendVerification(pendingEmail);
      toast.info(t("auth.confirmationResendRequested"));
    } catch (e) {
      toast.error(t(authErrorKey(e?.response?.data?.detail)));
    } finally {
      setResending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setError(null); setPendingEmail(null); setVerificationDeliveryFailed(false); setResetToken(""); setNewPassword(""); setConfirmPassword(""); setView("auth"); setWaitlistSuccess(false); setWaitlistFullName(""); } }}>
      <DialogContent {...(webChart && { "aria-describedby": undefined })} className={`${dialogTheme === "light" ? "light" : ""} bg-card border-border text-foreground max-w-sm p-0 gap-0 ${webChart ? "web-chart-auth max-h-[90dvh] overflow-y-auto motion-reduce:!animate-none" : ""}`} closeLabel={webChart ? t("frontendAudit.close") : undefined} overlayClassName={webChart ? "motion-reduce:!animate-none" : undefined} data-testid="auth-dialog">
        <div className="px-4 h-12 flex items-center border-b border-border">
          <DialogTitle className="text-[18px] font-semibold">{t("auth.myAccount")}</DialogTitle>
        </div>
        {message && (
          <div className="bg-[#2962ff]/10 border-b border-[#2962ff]/20 px-4 py-2.5 text-[16px] text-[#2962ff] font-medium">
            {message}
          </div>
        )}
        {pendingEmail ? (
          <div className="p-5 space-y-3 text-center" data-testid="verify-pending">
            <MailCheck size={34} className="mx-auto text-[#089981]" />
            {verificationDeliveryFailed ? (
              <p role="status" className="text-[17px]">{t("auth.confirmationDeliveryFailed")}</p>
            ) : (
              <>
                <p className="text-[17px]">
                  {t("auth.confirmationSentTo", { email: "__EMAIL__" }).split("__EMAIL__")[0]}
                  <strong className="font-semibold text-foreground">{pendingEmail}</strong>
                  {t("auth.confirmationSentTo", { email: "__EMAIL__" }).split("__EMAIL__")[1] || ""}
                </p>
                <p className="text-[16px] text-muted-foreground">{t("auth.confirmationInstructions")}</p>
              </>
            )}
            <button type="button" disabled={resending} onClick={resend} data-testid="resend-verification-button" className="text-[16px] text-[#2962ff] hover:underline disabled:opacity-50">{t("auth.resendEmail")}</button>
            <div>
              <button type="button" onClick={() => { setPendingEmail(null); setVerificationDeliveryFailed(false); setTab("login"); setView("auth"); setError(null); }} data-testid="back-to-login-button" className="h-11 px-4 rounded bg-[#2962ff] text-white text-[16px] font-semibold">{t("auth.backToLogin")}</button>
            </div>
          </div>
        ) : view === "registration_submitted" ? (
          <div className="p-5 space-y-3 text-center" data-testid="registration-submitted">
            <p role="status" className="text-[17px]">{t("auth.registrationSubmitted")}</p>
            <div className="flex flex-col gap-3">
              <button type="button" onClick={() => { setView("auth"); setTab("login"); setError(null); }} data-testid="registration-sign-in" className="h-11 px-4 rounded bg-[#2962ff] text-white text-[16px] font-semibold">{t("auth.signIn")}</button>
              <button type="button" onClick={() => { setForgotEmail(form.email); setView("forgot"); setError(null); }} className="text-[16px] text-[#2962ff] hover:underline">{t("auth.forgotPassword")}</button>
            </div>
          </div>
        ) : view === "forgot" ? (
          <div className="p-4 space-y-3" onKeyDown={(e) => e.key === "Enter" && !busy && handleForgotPasswordSubmit()}>
            <p className="text-[17px] text-muted-foreground">{t("auth.forgotPasswordDesc")}</p>
            {fieldLabel("forgot-email", "auth.emailAddress")}
            <input id={webChart ? `${fieldsId}-forgot-email` : undefined}
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder={t("auth.emailAddress")}
              data-testid="forgot-email-input"
              className={inputCls}
            />
            {error && <div className="text-[16px] text-[#f23645]" role={webChart ? "alert" : undefined} data-testid="auth-error">{error}</div>}
            <button
              type="button"
              onClick={handleForgotPasswordSubmit}
              disabled={busy || !forgotEmail.trim()}
              data-testid="forgot-submit-button"
              className="w-full h-12 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[17px] font-semibold flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {t("auth.sendResetLink")}
            </button>
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => { setView("auth"); setError(null); }}
                data-testid="forgot-back-login-button"
                className="text-[16px] text-[#2962ff] hover:underline"
              >
                {t("auth.backToLogin")}
              </button>
            </div>
          </div>
        ) : view === "reset_sent" ? (
          <div className="p-5 space-y-3 text-center" data-testid="reset-sent">
            <MailCheck size={34} className="mx-auto text-[#089981]" />
            <p className="text-[17px] font-medium">{t("auth.resetLinkSent")}</p>
            <p className="text-[16px] text-muted-foreground">{t("auth.resetInstructions", { email: forgotEmail })}</p>
            <div>
              <button
                type="button"
                onClick={() => { setView("auth"); setTab("login"); setError(null); }}
                data-testid="reset-sent-back-button"
                className="h-11 px-4 rounded bg-[#2962ff] text-white text-[16px] font-semibold"
              >
                {t("auth.backToLogin")}
              </button>
            </div>
          </div>
        ) : view === "reset" ? (
          <div className="p-4 space-y-3" onKeyDown={(e) => e.key === "Enter" && !busy && handleResetPasswordSubmit()}>
            <p className="text-[17px] font-semibold text-foreground">{t("auth.forgotPasswordTitle")}</p>
            {fieldLabel("reset-new-password", "auth.newPassword")}
            <div className="relative">
              <input id={webChart ? `${fieldsId}-reset-new-password` : undefined}
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("auth.newPassword")}
                data-testid="reset-new-password-input"
                className={`${inputCls} pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                data-testid="toggle-reset-new-password"
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldLabel("reset-confirm-password", "auth.confirmNewPassword")}
            <div className="relative">
              <input id={webChart ? `${fieldsId}-reset-confirm-password` : undefined}
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("auth.confirmNewPassword")}
                data-testid="reset-confirm-password-input"
                className={`${inputCls} pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                data-testid="toggle-reset-confirm-password"
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {newPassword.length > 0 && (
              <div className="space-y-1.5 p-2 rounded bg-background border border-border" data-testid="password-strength-container">
                <div className="flex items-center justify-between text-[15px]">
                  <span className="text-muted-foreground">{t("auth.strength")} :</span>
                  <span style={{ color: resetPwdInfo.level.color }} className="font-semibold" data-testid="password-strength-label">{resetPwdInfo.level.label}</span>
                </div>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className={`h-full transition-all duration-300 ${webChart ? "motion-reduce:transition-none" : ""}`} style={{ width: `${resetPwdInfo.level.percent}%`, backgroundColor: resetPwdInfo.level.color }} data-testid="password-strength-bar" />
                </div>
                <div className="grid grid-cols-2 gap-1 pt-1 text-[15px]">
                  {resetPwdInfo.checks.filter(c => c.active).map((c) => (
                    <div key={c.key} className={`flex items-center gap-1 ${c.pass ? "text-[#089981]" : "text-muted-foreground"}`} data-testid={`pwd-rule-${c.key}`}>
                      <span>{c.pass ? "✓" : "•"}</span>
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {error && <div className="text-[16px] text-[#f23645]" role={webChart ? "alert" : undefined} data-testid="auth-error">{error}</div>}
            <button
              type="button"
              onClick={handleResetPasswordSubmit}
              disabled={busy || !newPassword || !confirmPassword}
              data-testid="reset-submit-button"
              className="w-full h-12 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[17px] font-semibold flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {t("auth.resetPasswordButton")}
            </button>
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(v) => { setTab(v); setError(null); setWaitlistSuccess(false); }}>
            <TabsList className="w-full rounded-none bg-transparent border-b border-border h-11 px-2">
              <TabsTrigger value="login" data-testid="auth-tab-login" className={tabCls}>{t("auth.signIn")}</TabsTrigger>
              <TabsTrigger value="register" data-testid="auth-tab-register" className={tabCls}>
                {config.signup_enabled === false ? t("auth.waitlistTitle") : t("auth.signUp")}
              </TabsTrigger>
            </TabsList>
            <div className="p-4 space-y-3">
              {tab === "register" && config.signup_enabled === false ? (
                /* Registration closed => Waitlist flow */
                waitlistSuccess ? (
                  <div className="py-4 space-y-3 text-center" data-testid="waitlist-success-view">
                    <MailCheck size={38} className="mx-auto text-[#089981]" />
                    <h3 className="text-[18px] font-bold text-foreground">{t("auth.waitlistSuccessTitle")}</h3>
                    <p className="text-[16px] text-muted-foreground leading-relaxed">
                      {t("auth.waitlistSuccessDesc")}
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => { onOpenChange(false); setWaitlistSuccess(false); }}
                        className="h-11 px-5 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[16px] font-semibold transition"
                      >
                        {t("auth.waitlistClose")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3" onKeyDown={(e) => e.key === "Enter" && !busy && handleJoinWaitlist()}>
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-[16px] text-destructive flex items-start gap-2.5">
                      <Clock size={18} className="text-destructive shrink-0 mt-0.5" />
                      <div>
                        <strong className="block text-destructive font-semibold mb-0.5">{config.signup_disabled_message || t("auth.signupDisabled")}</strong>
                        <p className="text-[15px] text-muted-foreground">{t("auth.waitlistDesc")}</p>
                      </div>
                    </div>

                    {fieldLabel("waitlist-name", "auth.waitlistFullName")}
                    <input id={webChart ? `${fieldsId}-waitlist-name` : undefined}
                      value={waitlistFullName}
                      onChange={(e) => setWaitlistFullName(e.target.value)}
                      placeholder={t("auth.waitlistFullName")}
                      data-testid="waitlist-name-input"
                      className={inputCls}
                    />
                    {fieldLabel("waitlist-email", "auth.waitlistEmail")}
                    <input id={webChart ? `${fieldsId}-waitlist-email` : undefined}
                      type="email"
                      value={form.email}
                      onChange={set("email")}
                      placeholder={t("auth.waitlistEmail")}
                      data-testid="waitlist-email-input"
                      className={inputCls}
                    />

                    {error && <div className="text-[16px] text-[#f23645]" role={webChart ? "alert" : undefined} data-testid="auth-error">{error}</div>}

                    <button
                      type="button"
                      onClick={handleJoinWaitlist}
                      disabled={busy || !form.email.trim()}
                      data-testid="waitlist-submit-button"
                      className="w-full h-12 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[17px] font-semibold flex items-center justify-center gap-2"
                    >
                      {busy && <Loader2 size={16} className="animate-spin" />}
                      {busy ? t("auth.waitlistSubmitting") : t("auth.waitlistSubmit")}
                    </button>
                  </div>
                )
              ) : (
                /* Regular Login or Register */
                <div className="space-y-3" onKeyDown={(e) => e.key === "Enter" && !busy && submit()}>
                  <GoogleButton
                    onClick={() => {
                      const targetPath = location.pathname.startsWith("/chart") || location.pathname.startsWith("/app")
                        ? `${location.pathname}${window.location.search}`
                        : "/chart";
                      loginWithGoogle(targetPath);
                    }}
                    text={t("auth.continueWithGoogle")}
                  />
                  <div className="flex items-center gap-2 text-[15px] text-muted-foreground"><span className="flex-1 h-px bg-muted" />{t("auth.orByEmail")}<span className="flex-1 h-px bg-muted" /></div>
                  <TabsContent value="register" className="m-0 space-y-3">
                    {fieldLabel("register-name", "auth.fullNameOptional")}
                    <input id={webChart ? `${fieldsId}-register-name` : undefined} value={form.name} onChange={set("name")} placeholder={t("auth.fullNameOptional")} data-testid="register-name-input" className={inputCls} />
                  </TabsContent>
                  {fieldLabel("auth-email", "auth.emailAddress")}
                  <input id={webChart ? `${fieldsId}-auth-email` : undefined} type="email" value={form.email} onChange={set("email")} placeholder={t("auth.emailAddress")} data-testid="auth-email-input" className={inputCls} />
                  {fieldLabel("auth-password", "auth.password")}
                  <div className="relative">
                    <input id={webChart ? `${fieldsId}-auth-password` : undefined}
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={set("password")}
                      placeholder={tab === "register" ? t("auth.passwordMinChar", { min: policy.min_length }) : t("auth.password")}
                      data-testid="auth-password-input"
                      className={`${inputCls} pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      data-testid="toggle-auth-password"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {tab === "login" && (
                    <div className="flex justify-end text-[16px]">
                      <button
                        type="button"
                        onClick={() => { setView("forgot"); setError(null); setForgotEmail(form.email); }}
                        data-testid="login-forgot-password-link"
                        className="text-[#2962ff] hover:underline"
                      >
                        {t("auth.forgotPassword")}
                      </button>
                    </div>
                  )}
                  {tab === "register" && form.password.length > 0 && (
                    <div className="space-y-1.5 p-2 rounded bg-background border border-border" data-testid="password-strength-container">
                      <div className="flex items-center justify-between text-[15px]">
                        <span className="text-muted-foreground">{t("auth.strength")} :</span>
                        <span style={{ color: pwdInfo.level.color }} className="font-semibold" data-testid="password-strength-label">{pwdInfo.level.label}</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div className={`h-full transition-all duration-300 ${webChart ? "motion-reduce:transition-none" : ""}`} style={{ width: `${pwdInfo.level.percent}%`, backgroundColor: pwdInfo.level.color }} data-testid="password-strength-bar" />
                      </div>
                      <div className="grid grid-cols-2 gap-1 pt-1 text-[15px]">
                        {pwdInfo.checks.filter(c => c.active).map((c) => (
                          <div key={c.key} className={`flex items-center gap-1 ${c.pass ? "text-[#089981]" : "text-muted-foreground"}`} data-testid={`pwd-rule-${c.key}`}>
                            <span>{c.pass ? "✓" : "•"}</span>
                            <span>{c.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {error && <div className="text-[16px] text-[#f23645]" role={webChart ? "alert" : undefined} data-testid="auth-error">{error}</div>}
                  {tab === "register" && (
                    <div className="space-y-1 pt-0.5 text-[16px] text-[#089981]" data-testid="register-perks">
                      <div className="flex items-center gap-1.5" data-testid="perk-no-card">
                        <Check size={16} className="shrink-0" />
                        <span>{t("auth.noCreditCardRequired")}</span>
                      </div>
                      {config?.trial_days > 0 && (
                        <div className="flex items-center gap-1.5" data-testid="perk-trial-days">
                          <Check size={16} className="shrink-0" />
                          <span>{t("auth.trialDaysPeriod", { days: config.trial_days })}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <button type="button" onClick={submit} disabled={busy} data-testid="auth-submit-button" className="w-full h-12 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[17px] font-semibold flex items-center justify-center gap-2">
                    {busy && <Loader2 size={16} className="animate-spin" />}
                    {tab === "login" ? t("auth.signIn") : t("auth.createAccount")}
                  </button>
                </div>
              )}
            </div>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};
