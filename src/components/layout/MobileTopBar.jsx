import React from "react";
import { Sun, Moon, UserRound, Search, Layers, ChevronDown } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "@/i18n/LanguageContext";
import { WatchlistSwitcher } from "@/components/watchlist/WatchlistSwitcher";

export const MobileTopBar = ({
  user,
  theme = "dark",
  onToggleTheme,
  onOpenProfile,
  activeTab,
  lists,
  onAddSymbol,
  currentWorkspaceName = "Default",
  onOpenWorkspaceMenu,
  nativeAppearance = false,
}) => {
  const { t } = useTranslation();
  const workspaceButtonRef = useRef(null);
  const initial = (user?.alias || user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="relative z-10 h-12 shrink-0 bg-transparent flex items-center justify-between px-3">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {activeTab === "watchlist" ? (
          <div className="w-fit max-w-[calc(100%-8px)] min-w-0 flex-none">
            <WatchlistSwitcher {...lists} compact isMobile />
          </div>
        ) : activeTab === "chart" ? (
          <button
            ref={workspaceButtonRef}
            type="button"
            data-testid="mobile-workspace-menu-trigger"
            aria-label={t("workspaces.title")}
            aria-haspopup="dialog"
            onClick={() => onOpenWorkspaceMenu?.(workspaceButtonRef.current)}
            className="min-w-0 max-w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-muted/60 hover:bg-muted text-foreground font-semibold text-sm transition-colors"
          >
            <Layers size={16} className="shrink-0" />
            <span className="truncate">{currentWorkspaceName || "Default"}</span>
            <ChevronDown size={15} className="shrink-0 text-muted-foreground" />
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 shrink-0" data-mobile-header-actions>
        {activeTab === "watchlist" && (
          <button
            type="button"
            onClick={onAddSymbol}
            data-testid="mobile-watchlist-add-symbol"
            title={t("watchlist.addSymbol")}
            aria-label={t("watchlist.addSymbol")}
            className="p-2 rounded-md hover:bg-muted text-foreground transition-colors"
          >
            <Search size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === "dark" ? t("settings.switchToLight") : t("settings.switchToDark")}
          aria-label={theme === "dark" ? t("settings.switchToLight") : t("settings.switchToDark")}
          className="p-2 rounded-md hover:bg-muted text-foreground transition-colors"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button
          type="button"
          onClick={onOpenProfile}
          data-testid="mobile-profile-button"
          aria-current={nativeAppearance && activeTab === "profile" ? "page" : undefined}
          title={t("auth.profile")}
          aria-label={t("auth.profile")}
          className={`h-8 ${activeTab === "watchlist" ? "ml-0.5" : ""} ${user ? `w-8 p-0 rounded-full ${nativeAppearance ? "" : "ring-2 ring-[#2962ff]/40 shadow-[0_0_0_2px_rgba(41,98,255,0.18)]"}` : "px-2.5 rounded-md"} bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shrink-0 transition-colors`}
        >
          {user ? (
            <span data-testid="mobile-profile-initial" className={`w-full h-full rounded-full flex items-center justify-center ${nativeAppearance ? "" : "!bg-[#2962ff] text-white"}`} style={nativeAppearance ? undefined : { backgroundColor: "#2962ff" }}>
              {initial}
            </span>
          ) : (
            <>
              <UserRound size={15} />
              <span>{t("auth.profile")}</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};

export default MobileTopBar;
