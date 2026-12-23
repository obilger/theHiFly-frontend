import { profileActionClass } from "./ProfileAction";
import { ProfilePassword } from "./ProfilePassword";
import { formatSubscriptionDate } from "@/components/subscription/formatSubscriptionDate";
import { BillingManagement } from "@/components/subscription/BillingManagement";
import { useState } from "react";
import { Languages, Edit2, Check, X, LogIn, LogOut, Moon, Sun, Type, UserRound, Zap } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProfileVersions } from "@/components/auth/ProfileVersions";
import { useAuth, formatApiError } from "@/hooks/useAuth";
import { useTranslation } from "@/i18n/LanguageContext";
import { toast } from "sonner";


const FONT_SIZE_OPTIONS = [
  { value: "12", label: "settings.fontSmall" },
  { value: "14", label: "settings.fontMedium" },
  { value: "16", label: "settings.fontLarge" },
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
}) => {
  const { user, logout, updateProfile, checkAuth } = useAuth();
  const { t, lang, setLang } = useTranslation();
  const [isEditingPseudo, setIsEditingPseudo] = useState(false);
  const [pseudoVal, setPseudoVal] = useState("");
  const [isSavingPseudo, setIsSavingPseudo] = useState(false);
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
      const expDate = formatSubscriptionDate(subStatus?.subscription_expires_at, lang);

      return (
        <div className="mt-3 p-3 rounded-lg bg-muted/50 flex flex-col gap-2" data-testid="user-status-pro">
          <span className="self-start rounded bg-emerald-700 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
            {t("subscription.pro")}
          </span>
          {expDate && (
            <div className="text-[13px] text-foreground" data-testid="pro-expiration">
              {t("subscription.accessUntil", { date: expDate })}
            </div>
          )}
        </div>
      );
    }

    if (subStatus?.is_trial) {
      const trialDate = formatSubscriptionDate(subStatus?.trial_ends_at, lang);
      return (
        <div className="mt-3 p-3 rounded-lg bg-muted/50 flex-wrap flex items-center justify-between gap-2" data-testid="user-status-trial">
          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-medium text-foreground">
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
              className="h-8 px-3 rounded-md bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-semibold shrink-0 flex items-center gap-1 transition-colors"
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
      <div className="mt-3 p-3 rounded-lg bg-muted/50 flex-wrap flex items-center justify-between gap-2" data-testid="user-status-expired">
        <span className="text-[13px] font-medium text-foreground">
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
            className="h-8 px-3 rounded-md bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-semibold shrink-0 flex items-center gap-1 transition-colors"
          >
            <Zap size={10} className="fill-current" />
            <span>{t("subscription.upgrade")}</span>
          </button>
        )}
      </div>
    );
  };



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
      <DropdownMenuContent align="end" sideOffset={6} className="w-80 max-w-[calc(100vw-1rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-xl p-1.5 bg-card border-border text-foreground z-50 shadow-lg [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-ring" data-testid="account-menu">
        {user ? (
          <div className="px-3 py-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="min-w-0 text-base font-semibold truncate" data-testid="account-name">
                {user.alias ? (
                  <span className="flex items-baseline gap-1.5">
                    <span className="truncate">{user.alias}</span>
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
                  className="p-2 shrink-0 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                  title={t("auth.editPseudo")}
                >
                  <Edit2 size={12} />
                </button>
              )}
            </div>

            {isEditingPseudo ? (
              <div className="mt-2 p-2 bg-muted/40 rounded border border-border" onClick={(e) => e.stopPropagation()}>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  {t("auth.pseudo")}
                </label>
                <div className="flex items-center gap-1.5">
                  <input aria-label={t("auth.pseudo")}
                    type="text"
                    data-testid="pseudo-input"
                    value={pseudoVal}
                    onChange={(e) => setPseudoVal(e.target.value)}
                    placeholder={t("auth.pseudoPlaceholder")}
                    maxLength={30}
                    className="min-w-0 flex-1 h-8 bg-background border border-border rounded px-2 text-[12px] text-foreground outline-none focus:border-[#2962ff]"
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
                    className="h-8 w-8 shrink-0 bg-[#2962ff] hover:bg-[#1e53e5] text-white rounded grid place-items-center transition-colors disabled:opacity-50"
                    title={t("auth.savePseudo")}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("subscription.cancel")} data-testid="cancel-pseudo-btn"
                    onClick={handleCancelEditPseudo}
                    className="h-8 w-8 shrink-0 hover:bg-muted text-muted-foreground hover:text-foreground rounded grid place-items-center transition-colors"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : null}

            <div className="text-[13px] text-foreground [overflow-wrap:anywhere]" data-testid="account-email">{user.email}</div>
            <div className="text-xs text-muted-foreground mt-1">{user.provider === "google" ? t("auth.googleAccountSynced") : t("auth.emailAccountSynced")}</div>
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
        {user && (
          <>
            <BillingManagement menu status={subStatus} userId={user.user_id} />
            <ProfilePassword menu key={user.user_id || user.email} />
          </>
        )}
        <DropdownMenuSeparator className="bg-border" />

        {/* Theme Toggle Option */}
        <DropdownMenuItem
          data-testid="account-theme-toggle"
          onSelect={(e) => {
            e.preventDefault();
            if (onToggleTheme) onToggleTheme();
          }}
          className={profileActionClass + " justify-between"}
        >
          <div className="flex items-center gap-2">
            {theme === "dark" ? <Sun size={16} className="text-muted-foreground" /> : <Moon size={16} className="text-muted-foreground" />}
            <span>{t("settings.displayMode")}</span>
          </div>
          <span className="text-[13px] text-muted-foreground">
            {theme === "dark" ? t("settings.darkMode") : t("settings.lightMode")}
          </span>
        </DropdownMenuItem>

        {/* Watchlist Font Size Selector Dropdown */}
        {onFontSizeChange && (
          <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] text-foreground">
              <Type size={16} className="text-muted-foreground" />
              <span>{t("settings.watchlistFontSize")}</span>
            </div>
            <select
              aria-label={t("settings.watchlistFontSize")} data-testid="font-size-select"
              value={fontSize}
              onChange={(e) => onFontSizeChange(e.target.value)}
              className="bg-background border border-border text-foreground text-[13px] rounded-md w-28 h-9 px-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
            >
              {FONT_SIZE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.label)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Language Selector */}
        {setLang && (
          <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] text-foreground">
              <Languages size={16} className="text-muted-foreground" />
              <span>{t("settings.language")}</span>
            </div>
            <select
              aria-label={t("settings.language")} data-testid="account-language-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="bg-background border border-border text-foreground text-[13px] rounded-md w-28 h-9 px-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {user && (
          <>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem data-testid="account-logout-button" onSelect={logout} className="flex items-center gap-2 min-h-10 px-3 text-[13px] cursor-pointer focus:bg-muted focus:text-foreground">
              <LogOut size={14} /> {t("auth.logOut")}
            </DropdownMenuItem>
          </>
        )}

        <div className="px-3 py-1.5 border-t border-border text-[11px]">
          <ProfileVersions webVersionTestId="frontend-version" />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>

    </>
  );
};

export const LoginIcon = LogIn;
