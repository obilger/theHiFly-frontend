import { useState } from "react";
import { Edit2, Check, X, LogIn, LogOut, Moon, ShieldCheck, Sun, Type, UserRound, Zap, AlertCircle } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import pkg from "../../../package.json";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuth, formatApiError } from "@/hooks/useAuth";
import { ADMIN_PATH } from "@/lib/adminPath";
import { useTranslation } from "@/i18n/LanguageContext";
import { toast } from "sonner";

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

export const AccountMenu = ({
  onOpenAuth,
  theme = "dark",
  onToggleTheme,
  fontSize = "11",
  onFontSizeChange,
  triggerVariant = "default",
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
  const initial = (user?.alias || user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  const handleStartEditPseudo = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setPseudoVal(user?.alias || "");
    setIsEditingPseudo(true);
  };

  const handleCancelEditPseudo = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setIsEditingPseudo(false);
  };

  const handleSavePseudo = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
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

  const renderStatusBadge = () => {
    if (!user || !subStatus) return null;

    if (subStatus?.status === "active" || subStatus?.is_admin || subStatus?.has_legacy_access) {
      const expDate = formatSubscriptionDate(subStatus?.subscription_expires_at);
      const isCanceled = Boolean(subStatus?.cancel_at_period_end);

      return (
        <div className="mt-2 p-2 rounded-md bg-[#089981]/10 border border-[#089981]/30 flex flex-col gap-1.5" data-testid="user-status-pro">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#089981]">
              <span className="bg-[#089981] text-white text-[10px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider">{t("subscription.pro")}</span>
            </div>
          </div>
          {expDate && (
            <div className="text-[10px] text-muted-foreground" data-testid="pro-expiration">
              {isCanceled
                ? t("subscription.subscriptionEnds", { date: expDate })
                : t("subscription.nextRenewal", { date: expDate })}
            </div>
          )}

          {/* Subscription Action Button: Cancel or Resume */}
          {!subStatus?.has_legacy_access && !subStatus?.is_admin && (
            <div className="pt-1 border-t border-[#089981]/20 flex items-center justify-between">
              {isCanceled ? (
                <button
                  type="button"
                  data-testid="reactivate-subscription-btn"
                  disabled={isReactivating}
                  onClick={async (e) => {
                    e.stopPropagation();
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
                  className="text-[10px] font-semibold text-[#2962ff] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {t("subscription.reactivate")}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="cancel-subscription-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmCancelOpen(true);
                  }}
                  className="text-[10px] font-medium text-muted-foreground hover:text-[#f23645] hover:underline cursor-pointer transition-colors"
                >
                  {t("subscription.unsubscribe")}
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (subStatus?.is_trial) {
      const trialDate = formatSubscriptionDate(subStatus?.trial_ends_at);
      return (
        <div className="mt-2 p-2 rounded-md bg-[#2962ff]/10 border border-[#2962ff]/30 flex items-center justify-between gap-2" data-testid="user-status-trial">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-medium text-[#2962ff] truncate">
              {t("subscription.trialUntil", { date: trialDate })}
            </span>
          </div>
          {onOpenPaywall && (
            <button
              type="button"
              data-testid="upgrade-button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPaywall();
              }}
              className="h-6 px-2 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[10px] font-bold shrink-0 flex items-center gap-1 transition-colors"
            >
              <Zap size={10} className="fill-current" />
              <span>{t("subscription.upgrade")}</span>
            </button>
          )}
        </div>
      );
    }

    const isSubscriptionExpired = subStatus?.status === "subscription_expired";
    const expiredLabel = isSubscriptionExpired ? t("subscription.subscriptionExpired") : t("subscription.trialExpired");

    return (
      <div className="mt-2 p-2 rounded-md bg-[#f23645]/10 border border-[#f23645]/30 flex items-center justify-between gap-2" data-testid="user-status-expired">
        <span className="text-[11px] font-medium text-[#f23645] capitalize">
          {expiredLabel}
        </span>
        {onOpenPaywall && (
          <button
            type="button"
            data-testid="upgrade-button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPaywall();
            }}
            className="h-6 px-2 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[10px] font-bold shrink-0 flex items-center gap-1 transition-colors"
          >
            <Zap size={10} className="fill-current" />
            <span>{t("subscription.upgrade")}</span>
          </button>
        )}
      </div>
    );
  };

  const handleConfirmCancel = async () => {
    setIsCanceling(true);
    try {
      const expDate = formatSubscriptionDate(subStatus?.subscription_expires_at);
      if (onCancelSubscription) {
        await onCancelSubscription();
      }
      toast.success(t("subscription.unsubscribeSuccess", { date: expDate }));
      setConfirmCancelOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Error");
    } finally {
      setIsCanceling(false);
    }
  };

  const expDateFormatted = formatSubscriptionDate(subStatus?.subscription_expires_at);

  const handleDropdownOpenChange = (open) => {
    if (open) {
      if (checkAuth) {
        checkAuth({ minInterval: 5000 });
      }
      if (onCheckStatus) {
        onCheckStatus({ silent: true, minInterval: 5000 });
      }
    }
  };

  return (
    <>
    <DropdownMenu onOpenChange={handleDropdownOpenChange}>
      <DropdownMenuTrigger asChild>
        {user ? (
          <button type="button" data-testid="account-menu-button" title={user.email} className="w-8 h-8 rounded-full overflow-hidden bg-[#2962ff] text-white grid place-items-center text-xs font-bold shrink-0 ring-offset-1 ring-offset-background hover:ring-2 hover:ring-[#2962ff]/60">
            {user.picture ? <img src={user.picture} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initial}
          </button>
        ) : triggerVariant === "icon" ? (
          <button
            type="button"
            data-testid="account-menu-guest-button"
            title={t("auth.profileAndSettings")}
            className="w-9 h-9 rounded grid place-items-center text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <UserRound size={18} />
          </button>
        ) : (
          <button
            type="button"
            data-testid="account-menu-guest-button"
            title={t("auth.profileAndSettings")}
            className="h-7 px-3 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[13px] font-medium flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <UserRound size={15} />
            <span>{t("auth.profile")}</span>
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-64 bg-card border-border text-foreground z-50" data-testid="account-menu">
        {user ? (
          <div className="px-3 py-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-[13px] font-semibold truncate" data-testid="account-name">
                {user.alias ? (
                  <span className="flex items-baseline gap-1.5">
                    <span>{user.alias}</span>
                    <span className="text-[11px] font-normal text-muted-foreground truncate">({user.name})</span>
                  </span>
                ) : (
                  user.name
                )}
              </div>
              {!isEditingPseudo && (
                <button
                  type="button"
                  data-testid="edit-pseudo-btn"
                  onClick={handleStartEditPseudo}
                  className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                  title={t("auth.editPseudo")}
                >
                  <Edit2 size={12} />
                </button>
              )}
            </div>

            {isEditingPseudo ? (
              <div className="mt-2 p-2 bg-muted/40 rounded border border-border" onClick={(e) => e.stopPropagation()}>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">
                  {t("auth.pseudo")}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-testid="pseudo-input"
                    value={pseudoVal}
                    onChange={(e) => setPseudoVal(e.target.value)}
                    placeholder={t("auth.pseudoPlaceholder")}
                    maxLength={30}
                    className="flex-1 h-7 bg-background border border-border rounded px-2 text-[12px] text-foreground outline-none focus:border-[#2962ff]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSavePseudo(e);
                      if (e.key === "Escape") handleCancelEditPseudo(e);
                    }}
                    autoFocus
                  />
                  <button
                    type="button"
                    data-testid="save-pseudo-btn"
                    disabled={isSavingPseudo}
                    onClick={handleSavePseudo}
                    className="h-7 w-7 bg-[#2962ff] hover:bg-[#1e53e5] text-white rounded grid place-items-center transition-colors disabled:opacity-50"
                    title={t("auth.savePseudo")}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    data-testid="cancel-pseudo-btn"
                    onClick={handleCancelEditPseudo}
                    className="h-7 w-7 hover:bg-muted text-muted-foreground hover:text-foreground rounded grid place-items-center transition-colors"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : null}

            <div className="text-[11px] text-muted-foreground truncate mt-0.5" data-testid="account-email">{user.email}</div>
            <div className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wide">{user.provider === "google" ? t("auth.googleAccountSynced") : t("auth.emailAccountSynced")}</div>
            {renderStatusBadge()}
          </div>
        ) : (
          <div className="px-3 py-2">
            <div className="text-[13px] font-semibold" data-testid="account-guest-title">{t("auth.guest")}</div>
            <div className="text-[11px] text-muted-foreground">{t("auth.signInNotice")}</div>
            <button
              type="button"
              data-testid="account-login-button"
              onClick={onOpenAuth}
              className="mt-2 w-full h-7 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogIn size={14} />
              <span>{t("auth.signInOrSignUp")}</span>
            </button>
          </div>
        )}
        <DropdownMenuSeparator className="bg-border" />

        {/* Theme Toggle Option */}
        <DropdownMenuItem
          data-testid="account-theme-toggle"
          onSelect={(e) => {
            e.preventDefault();
            if (onToggleTheme) onToggleTheme();
          }}
          className="flex items-center justify-between text-[13px] cursor-pointer focus:bg-muted focus:text-foreground"
        >
          <div className="flex items-center gap-2">
            {theme === "dark" ? <Sun size={14} className="text-[#ff9800]" /> : <Moon size={14} className="text-[#2962ff]" />}
            <span>{theme === "dark" ? t("settings.modeDark") : t("settings.modeLight")}</span>
          </div>
          <span className="text-[11px] text-muted-foreground capitalize">
            {theme === "dark" ? t("settings.darkMode") : t("settings.lightMode")}
          </span>
        </DropdownMenuItem>

        {/* Watchlist Font Size Selector Dropdown */}
        {onFontSizeChange && (
          <div className="px-3 py-2 border-t border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-foreground shrink-0">
              <Type size={14} className="text-[#2962ff]" />
              <span>{t("settings.watchlistFontSize")}</span>
            </div>
            <select
              data-testid="font-size-select"
              value={fontSize}
              onChange={(e) => onFontSizeChange(e.target.value)}
              className="bg-background border border-border text-foreground text-[12px] rounded px-2 py-1 outline-none cursor-pointer focus:border-[#2962ff]"
            >
              {FONT_SIZE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Language Selector */}
        {setLang && (
          <div className="px-3 py-2 border-t border-border flex items-center justify-between gap-2">
            <div className="text-[12px] font-medium text-foreground shrink-0">
              <span>{t("settings.language")}</span>
            </div>
            <select
              data-testid="account-language-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="bg-background border border-border text-foreground text-[12px] rounded px-2 py-1 outline-none cursor-pointer focus:border-[#2962ff]"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {user && user.is_admin && (
          <>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem data-testid="account-admin-link" onSelect={() => { window.location.href = `/${ADMIN_PATH}`; }} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-muted focus:text-foreground">
              <ShieldCheck size={14} /> {t("auth.admin")}
            </DropdownMenuItem>
          </>
        )}

        {user && (
          <>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem data-testid="account-logout-button" onSelect={logout} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-muted focus:text-foreground">
              <LogOut size={14} /> {t("auth.logOut")}
            </DropdownMenuItem>
          </>
        )}

        {/* Frontend Version */}
        <div className="px-3 py-1.5 border-t border-border text-center">
          <span className="text-[10px] text-muted-foreground" data-testid="frontend-version">
            v{pkg.version}
          </span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>

    {/* Confirmation Dialog for Cancellation */}
    <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
      <DialogContent className="sm:max-w-md bg-card border-border text-foreground" data-testid="confirm-cancel-dialog">
        <DialogHeader>
          <div className="flex items-center gap-2 text-[#f23645] mb-1">
            <AlertCircle size={20} />
            <DialogTitle className="text-base font-semibold text-foreground">
              {t("subscription.confirmCancelTitle")}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1 leading-relaxed">
            {t("subscription.confirmCancelMessage", { date: expDateFormatted })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0 mt-3">
          <button
            type="button"
            onClick={() => setConfirmCancelOpen(false)}
            className="h-8 px-3 rounded border border-border text-xs font-medium hover:bg-muted transition-colors"
          >
            {t("subscription.keepSubscription")}
          </button>
          <button
            type="button"
            data-testid="confirm-cancel-action-btn"
            disabled={isCanceling}
            onClick={handleConfirmCancel}
            className="h-8 px-3 rounded bg-[#f23645] hover:bg-[#d92c3a] text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {isCanceling ? "..." : t("subscription.confirmCancelAction")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
};

export const LoginIcon = LogIn;
