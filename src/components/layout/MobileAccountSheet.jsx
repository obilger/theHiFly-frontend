import React, { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth, formatApiError } from "@/hooks/useAuth";
import { Sun, Moon, LogIn, LogOut, Zap, Edit2, Check, X, AlertCircle, Type } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/LanguageContext";
import { toast } from "sonner";
import pkg from "../../../package.json";

const formatSubscriptionDate = (dateString) => {
  if (!dateString) return "";
  try {
    const dt = new Date(dateString);
    if (isNaN(dt.getTime())) return "";
    const day = dt.getDate();
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const month = months[dt.getMonth()];
    const year = dt.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return "";
  }
};

const FONT_SIZE_OPTIONS = [
  { value: "12", label: "Small" },
  { value: "14", label: "Medium" },
  { value: "16", label: "Large" },
];

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "es", label: "Español" },
  { value: "it", label: "Italiano" },
];

export const MobileAccountContent = ({
  theme,
  onToggleTheme,
  fontSize = "14",
  onFontSizeChange,
  onOpenAuth,
  subStatus,
  onOpenPaywall,
  onCheckStatus,
  onCancelSubscription,
  onReactivateSubscription,
}) => {
  const { user, logout, updateProfile, checkAuth } = useAuth();
  const { t, lang, setLang } = useTranslation();
  const [isEditingPseudo, setIsEditingPseudo] = useState(false);
  const [pseudoVal, setPseudoVal] = useState("");
  const [isSavingPseudo, setIsSavingPseudo] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [isReactivating, setIsReactivating] = useState(false);

  useEffect(() => {
    if (user) {
      if (checkAuth) {
        checkAuth({ minInterval: 5000 });
      }
      if (onCheckStatus) {
        onCheckStatus({ silent: true, minInterval: 5000 });
      }
    }
  }, [user, checkAuth, onCheckStatus]);

  const expDateFormatted = formatSubscriptionDate(subStatus?.subscription_expires_at);

  const handleConfirmCancel = async () => {
    setIsCanceling(true);
    try {
      if (onCancelSubscription) {
        await onCancelSubscription();
      }
      toast.success(t("subscription.unsubscribeSuccess", { date: expDateFormatted }));
      setConfirmCancelOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Error");
    } finally {
      setIsCanceling(false);
    }
  };

  const handleStartEditPseudo = () => {
    setPseudoVal(user?.alias || "");
    setIsEditingPseudo(true);
  };

  const handleSavePseudo = async () => {
    const trimmed = pseudoVal.trim();
    if (trimmed && (trimmed.length < 3 || trimmed.length > 30)) {
      toast.error(trimmed.length < 3 ? t("auth.pseudoTooShort") : t("auth.pseudoTooLong"));
      return;
    }
    setIsSavingPseudo(true);
    try {
      await updateProfile({ alias: trimmed });
      toast.success(t("auth.pseudoUpdated"));
      setIsEditingPseudo(false);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    } finally {
      setIsSavingPseudo(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-background" data-testid="mobile-profile-page">
      <div className="px-4 py-3 border-b border-border bg-card shrink-0 text-left">
        <h2 className="text-lg font-semibold text-foreground">{t("auth.profile")}</h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-6">
        {/* User Profile Info */}
        <div className="bg-muted/40 p-3 rounded-lg flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xl">
                {(user?.alias || user?.name || user?.email || "?").charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-base truncate">
                    {user?.alias || user?.name || user?.email || t("auth.guest")}
                  </span>
                  {user && !isEditingPseudo && (
                    <button
                      type="button"
                      onClick={handleStartEditPseudo}
                      className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                      title={t("auth.editPseudo")}
                    >
                      <Edit2 size={12} />
                    </button>
                  )}
                </div>
                {user?.alias && <span className="text-[13px] text-muted-foreground truncate">{user.name}</span>}
                <span className="text-[14px] text-muted-foreground truncate">{user ? user.email : t("auth.notConnected")}</span>
              </div>
            </div>
            {user ? (
              <Button size="sm" variant="outline" className="gap-1 text-[14px]" onClick={() => logout()}>
                <LogOut size={14} />
                <span>{t("auth.logOut")}</span>
              </Button>
            ) : (
              <Button size="sm" variant="default" className="gap-1 text-[14px]" onClick={onOpenAuth}>
                <LogIn size={14} />
                <span>{t("auth.signInOrSignUp")}</span>
              </Button>
            )}
          </div>

          {/* Mobile Edit Pseudo Input */}
          {user && isEditingPseudo && (
            <div className="p-2.5 bg-background/80 rounded-md border border-border">
              <label className="block text-[12px] font-semibold uppercase text-muted-foreground mb-1">
                {t("auth.pseudo")}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={pseudoVal}
                  onChange={(e) => setPseudoVal(e.target.value)}
                  placeholder={t("auth.pseudoPlaceholder")}
                  maxLength={30}
                  className="flex-1 h-8 bg-card border border-border rounded px-2 text-[14px] text-foreground outline-none focus:border-primary"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSavePseudo();
                    if (e.key === "Escape") setIsEditingPseudo(false);
                  }}
                  autoFocus
                />
                <Button
                  size="sm"
                  disabled={isSavingPseudo}
                  onClick={handleSavePseudo}
                  className="h-8 w-8 p-0"
                  title={t("auth.savePseudo")}
                >
                  <Check size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsEditingPseudo(false)}
                  className="h-8 w-8 p-0"
                >
                  <X size={14} />
                </Button>
              </div>
            </div>
          )}

          {/* Mobile Subscription Status Section */}
          {user && subStatus && (
            <div className="pt-2 border-t border-border/50">
              {subStatus.status === "active" || subStatus.is_admin || subStatus.has_legacy_access ? (
                <div className="flex flex-col gap-1.5 bg-[#089981]/10 border border-[#089981]/30 p-2.5 rounded-md" data-testid="mobile-user-status-pro">
                  <div className="flex items-center justify-between">
                    <span className="bg-[#089981] text-white text-[12px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                      {t("subscription.pro")}
                    </span>
                  </div>
                  {subStatus.subscription_expires_at && (
                    <span className="text-[14px] text-muted-foreground" data-testid="mobile-pro-expiration">
                      {subStatus.cancel_at_period_end
                        ? t("subscription.subscriptionEnds", { date: expDateFormatted })
                        : t("subscription.nextRenewal", { date: expDateFormatted })}
                    </span>
                  )}

                  {/* Mobile Cancel or Resume Button */}
                  {!subStatus.has_legacy_access && !subStatus.is_admin && (
                    <div className="pt-1.5 border-t border-[#089981]/20 flex items-center justify-between">
                      {subStatus.cancel_at_period_end ? (
                        <button
                          type="button"
                          disabled={isReactivating}
                          onClick={async () => {
                            if (!onReactivateSubscription) return;
                            setIsReactivating(true);
                            try {
                              await onReactivateSubscription();
                              toast.success(t("subscription.reactivateSuccess"));
                            } catch (err) {
                              toast.error(err?.response?.data?.detail || "Error");
                            } finally {
                              setIsReactivating(false);
                            }
                          }}
                          className="text-[14px] font-semibold text-[#2962ff] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {t("subscription.reactivate")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOpen(true)}
                          className="text-[14px] font-medium text-muted-foreground hover:text-[#f23645] hover:underline cursor-pointer transition-colors"
                        >
                          {t("subscription.unsubscribe")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : subStatus.is_trial ? (
                <div className="flex items-center justify-between bg-[#2962ff]/10 border border-[#2962ff]/30 p-2 rounded-md gap-2">
                  <span className="text-[14px] font-medium text-[#2962ff] truncate">
                    {t("subscription.trialUntil", { date: formatSubscriptionDate(subStatus.trial_ends_at) })}
                  </span>
                  {onOpenPaywall && (
                    <Button size="sm" className="h-7 px-2.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[14px] font-bold gap-1 shrink-0" onClick={onOpenPaywall}>
                      <Zap size={12} className="fill-current" />
                      <span>{t("subscription.upgrade")}</span>
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between bg-[#f23645]/10 border border-[#f23645]/30 p-2 rounded-md gap-2">
                  <span className="text-[14px] font-medium text-[#f23645]">
                    {t("subscription.trialExpired")}
                  </span>
                  {onOpenPaywall && (
                    <Button size="sm" className="h-7 px-2.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[14px] font-bold gap-1 shrink-0" onClick={onOpenPaywall}>
                      <Zap size={12} className="fill-current" />
                      <span>{t("subscription.upgrade")}</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Language Section */}
        <div className="space-y-2">
          <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.language")}</h3>
          <div className="p-3 rounded-lg bg-muted/30 flex items-center justify-between gap-3">
            <div className="text-base font-medium text-foreground">
              <span>{t("settings.language")}</span>
            </div>
            <select
              data-testid="mobile-account-language-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="bg-background border border-border text-foreground text-[14px] rounded px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#2962ff]"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Theme Section */}
        <div className="space-y-2">
          <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.theme")}</h3>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors"
          >
            <span className="text-base font-medium">{t("settings.displayMode")}</span>
            <div className="flex items-center gap-2 text-base text-muted-foreground">
              {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
              <span className="capitalize">{theme === "dark" ? t("settings.darkMode") : t("settings.lightMode")}</span>
            </div>
          </button>
        </div>

        {/* Watchlist Font Size Section */}
        {onFontSizeChange && (
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.watchlistFontSize")}</h3>
            <div className="p-3 rounded-lg bg-muted/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-base font-medium text-foreground">
                <Type size={16} className="text-[#2962ff]" />
                <span>{t("settings.watchlistFontSize")}</span>
              </div>
              <select
                data-testid="mobile-font-size-select"
                value={fontSize}
                onChange={(e) => onFontSizeChange(e.target.value)}
                className="bg-background border border-border text-foreground text-[14px] rounded px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#2962ff]"
              >
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Frontend Version */}
        <div className="pt-2 pb-4 text-center">
          <span className="text-[14px] text-muted-foreground" data-testid="mobile-frontend-version">
            v{pkg.version}
          </span>
        </div>
      </div>

      {/* Confirmation Dialog for Mobile Cancellation */}
      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#f23645] mb-1">
              <AlertCircle size={20} />
              <DialogTitle className="text-lg font-semibold text-foreground">
                {t("subscription.confirmCancelTitle")}
              </DialogTitle>
            </div>
            <DialogDescription className="text-[14px] text-muted-foreground pt-1 leading-relaxed">
              {t("subscription.confirmCancelMessage", { date: expDateFormatted })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-3 flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmCancelOpen(false)}
              className="text-[14px]"
            >
              {t("subscription.keepSubscription")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isCanceling}
              onClick={handleConfirmCancel}
              className="bg-[#f23645] hover:bg-[#d92c3a] text-white text-[14px] font-semibold"
            >
              {isCanceling ? "..." : t("subscription.confirmCancelAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export const MobileAccountSheet = ({
  open,
  onOpenChange,
  theme,
  onToggleTheme,
  fontSize = "14",
  onFontSizeChange,
  onOpenAuth,
  subStatus,
  onOpenPaywall,
  onCheckStatus,
  onCancelSubscription,
  onReactivateSubscription,
}) => {
  const { user, logout, updateProfile, checkAuth } = useAuth();
  const { t, lang, setLang } = useTranslation();
  const [isEditingPseudo, setIsEditingPseudo] = useState(false);
  const [pseudoVal, setPseudoVal] = useState("");
  const [isSavingPseudo, setIsSavingPseudo] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [isReactivating, setIsReactivating] = useState(false);

  useEffect(() => {
    if (open && user) {
      if (checkAuth) {
        checkAuth({ minInterval: 5000 });
      }
      if (onCheckStatus) {
        onCheckStatus({ silent: true, minInterval: 5000 });
      }
    }
  }, [open, user, checkAuth, onCheckStatus]);

  const expDateFormatted = formatSubscriptionDate(subStatus?.subscription_expires_at);

  const handleConfirmCancel = async () => {
    setIsCanceling(true);
    try {
      if (onCancelSubscription) {
        await onCancelSubscription();
      }
      toast.success(t("subscription.unsubscribeSuccess", { date: expDateFormatted }));
      setConfirmCancelOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Error");
    } finally {
      setIsCanceling(false);
    }
  };

  const handleStartEditPseudo = () => {
    setPseudoVal(user?.alias || "");
    setIsEditingPseudo(true);
  };

  const handleSavePseudo = async () => {
    const trimmed = pseudoVal.trim();
    if (trimmed && (trimmed.length < 3 || trimmed.length > 30)) {
      toast.error(trimmed.length < 3 ? t("auth.pseudoTooShort") : t("auth.pseudoTooLong"));
      return;
    }
    setIsSavingPseudo(true);
    try {
      await updateProfile({ alias: trimmed });
      toast.success(t("auth.pseudoUpdated"));
      setIsEditingPseudo(false);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    } finally {
      setIsSavingPseudo(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[75vh] p-4 flex flex-col bg-card border-t border-border rounded-t-xl overflow-y-auto">
        <SheetHeader className="pb-3 border-b border-border shrink-0 text-left">
          <SheetTitle className="text-lg font-semibold">{t("settings.accountAndSettings")}</SheetTitle>
        </SheetHeader>

        <div className="flex-1 py-4 space-y-6">
          {/* User Profile Info */}
          <div className="bg-muted/40 p-3 rounded-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xl">
                  {(user?.alias || user?.name || user?.email || "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-base truncate">
                      {user?.alias || user?.name || user?.email || t("auth.guest")}
                    </span>
                    {user && !isEditingPseudo && (
                      <button
                        type="button"
                        onClick={handleStartEditPseudo}
                        className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                        title={t("auth.editPseudo")}
                      >
                        <Edit2 size={12} />
                      </button>
                    )}
                  </div>
                  {user?.alias && <span className="text-[13px] text-muted-foreground truncate">{user.name}</span>}
                  <span className="text-[14px] text-muted-foreground truncate">{user ? user.email : t("auth.notConnected")}</span>
                </div>
              </div>
              {user ? (
                <Button size="sm" variant="outline" className="gap-1 text-[14px]" onClick={() => logout()}>
                  <LogOut size={14} />
                  <span>{t("auth.logOut")}</span>
                </Button>
              ) : (
                <Button size="sm" variant="default" className="gap-1 text-[14px]" onClick={() => { onOpenChange(false); onOpenAuth(); }}>
                  <LogIn size={14} />
                  <span>{t("auth.signIn")}</span>
                </Button>
              )}
            </div>

            {/* Mobile Edit Pseudo Input */}
            {user && isEditingPseudo && (
              <div className="p-2.5 bg-background/80 rounded-md border border-border">
                <label className="block text-[12px] font-semibold uppercase text-muted-foreground mb-1">
                  {t("auth.pseudo")}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={pseudoVal}
                    onChange={(e) => setPseudoVal(e.target.value)}
                    placeholder={t("auth.pseudoPlaceholder")}
                    maxLength={30}
                    className="flex-1 h-8 bg-card border border-border rounded px-2 text-[14px] text-foreground outline-none focus:border-primary"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSavePseudo();
                      if (e.key === "Escape") setIsEditingPseudo(false);
                    }}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    disabled={isSavingPseudo}
                    onClick={handleSavePseudo}
                    className="h-8 w-8 p-0"
                    title={t("auth.savePseudo")}
                  >
                    <Check size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsEditingPseudo(false)}
                    className="h-8 w-8 p-0"
                  >
                    <X size={14} />
                  </Button>
                </div>
              </div>
            )}

            {/* Mobile Subscription Status Section */}
            {user && subStatus && (
              <div className="pt-2 border-t border-border/50">
                {subStatus.status === "active" || subStatus.is_admin || subStatus.has_legacy_access ? (
                  <div className="flex flex-col gap-1.5 bg-[#089981]/10 border border-[#089981]/30 p-2.5 rounded-md" data-testid="mobile-user-status-pro">
                    <div className="flex items-center justify-between">
                      <span className="bg-[#089981] text-white text-[12px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                        {t("subscription.pro")}
                      </span>
                    </div>
                    {subStatus.subscription_expires_at && (
                      <span className="text-[14px] text-muted-foreground" data-testid="mobile-pro-expiration">
                        {subStatus.cancel_at_period_end
                          ? t("subscription.subscriptionEnds", { date: expDateFormatted })
                          : t("subscription.nextRenewal", { date: expDateFormatted })}
                      </span>
                    )}

                    {/* Mobile Cancel or Resume Button */}
                    {!subStatus.has_legacy_access && !subStatus.is_admin && (
                      <div className="pt-1.5 border-t border-[#089981]/20 flex items-center justify-between">
                        {subStatus.cancel_at_period_end ? (
                          <button
                            type="button"
                            disabled={isReactivating}
                            onClick={async () => {
                              if (!onReactivateSubscription) return;
                              setIsReactivating(true);
                              try {
                                await onReactivateSubscription();
                                toast.success(t("subscription.reactivateSuccess"));
                              } catch (err) {
                                toast.error(err?.response?.data?.detail || "Error");
                              } finally {
                                setIsReactivating(false);
                              }
                            }}
                            className="text-[14px] font-semibold text-[#2962ff] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {t("subscription.reactivate")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelOpen(true)}
                            className="text-[14px] font-medium text-muted-foreground hover:text-[#f23645] hover:underline cursor-pointer transition-colors"
                          >
                            {t("subscription.unsubscribe")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : subStatus.is_trial ? (
                  <div className="flex items-center justify-between bg-[#2962ff]/10 border border-[#2962ff]/30 p-2 rounded-md gap-2">
                    <span className="text-[14px] font-medium text-[#2962ff] truncate">
                      {t("subscription.trialUntil", { date: formatSubscriptionDate(subStatus.trial_ends_at) })}
                    </span>
                    {onOpenPaywall && (
                      <Button size="sm" className="h-7 px-2.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[14px] font-bold gap-1 shrink-0" onClick={() => { onOpenChange(false); onOpenPaywall(); }}>
                        <Zap size={12} className="fill-current" />
                        <span>{t("subscription.upgrade")}</span>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-[#f23645]/10 border border-[#f23645]/30 p-2 rounded-md gap-2">
                    <span className="text-[14px] font-medium text-[#f23645]">
                      {subStatus.status === "subscription_expired"
                        ? t("subscription.subscriptionExpired")
                        : t("subscription.trialExpired")}
                    </span>
                    {onOpenPaywall && (
                      <Button size="sm" className="h-7 px-2.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[14px] font-bold gap-1 shrink-0" onClick={() => { onOpenChange(false); onOpenPaywall(); }}>
                        <Zap size={12} className="fill-current" />
                        <span>{t("subscription.upgrade")}</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Language Section */}
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.language")}</h3>
            <div className="p-3 rounded-lg bg-muted/30 flex items-center justify-between gap-3">
              <div className="text-base font-medium text-foreground">
                <span>{t("settings.language")}</span>
              </div>
              <select
                data-testid="mobile-account-language-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-background border border-border text-foreground text-[14px] rounded px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#2962ff]"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Theme Section */}
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.theme")}</h3>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors"
            >
              <span className="text-base font-medium">{t("settings.displayMode")}</span>
              <div className="flex items-center gap-2 text-base text-muted-foreground">
                {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
                <span className="capitalize">{theme === "dark" ? t("settings.darkMode") : t("settings.lightMode")}</span>
              </div>
            </button>
          </div>

          {/* Watchlist Font Size Section */}
          {onFontSizeChange && (
            <div className="space-y-2">
              <h3 className="text-[14px] font-semibold text-muted-foreground uppercase tracking-wider">{t("settings.watchlistFontSize")}</h3>
              <div className="p-3 rounded-lg bg-muted/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-base font-medium text-foreground">
                  <Type size={16} className="text-[#2962ff]" />
                  <span>{t("settings.watchlistFontSize")}</span>
                </div>
                <select
                  data-testid="mobile-font-size-select"
                  value={fontSize}
                  onChange={(e) => onFontSizeChange(e.target.value)}
                  className="bg-background border border-border text-foreground text-[14px] rounded px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#2962ff]"
                >
                  {FONT_SIZE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Frontend Version */}
          <div className="pt-2 pb-4 text-center">
            <span className="text-[14px] text-muted-foreground" data-testid="mobile-sheet-frontend-version">
              v{pkg.version}
            </span>
          </div>

        </div>
      </SheetContent>

      {/* Confirmation Dialog for Mobile Cancellation */}
      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#f23645] mb-1">
              <AlertCircle size={20} />
              <DialogTitle className="text-lg font-semibold text-foreground">
                {t("subscription.confirmCancelTitle")}
              </DialogTitle>
            </div>
            <DialogDescription className="text-[14px] text-muted-foreground pt-1 leading-relaxed">
              {t("subscription.confirmCancelMessage", { date: expDateFormatted })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-3 flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmCancelOpen(false)}
              className="text-[14px]"
            >
              {t("subscription.keepSubscription")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isCanceling}
              onClick={handleConfirmCancel}
              className="bg-[#f23645] hover:bg-[#d92c3a] text-white text-[14px] font-semibold"
            >
              {isCanceling ? "..." : t("subscription.confirmCancelAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
};

export default MobileAccountSheet;
