import React from "react";
import { Search, Sun, Moon, Settings, UserRound } from "lucide-react";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

export const MobileTopBar = ({
  symbol,
  onOpenSearch,
  theme = "dark",
  onToggleTheme,
  onOpenProfile,
  onOpenChartSettings,
}) => {
  const { t } = useTranslation();
  return (
    <header className="h-12 shrink-0 border-b border-border bg-card flex items-center justify-between px-3 z-20">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-muted/60 hover:bg-muted text-foreground transition-colors font-semibold text-sm"
        >
          <Search size={15} className="text-muted-foreground" />
          <span>{displaySymbol(symbol)}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {onOpenChartSettings && (
          <button
            type="button"
            onClick={onOpenChartSettings}
            data-testid="mobile-chart-settings-button"
            title={t("settings.chartSettings")}
            aria-label={t("settings.chartSettings")}
            className="p-2 rounded-md hover:bg-muted text-foreground transition-colors"
          >
            <Settings size={18} />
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
          title={t("auth.profile")}
          aria-label={t("auth.profile")}
          className="h-8 px-2.5 rounded-md bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[13px] font-medium flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <UserRound size={15} />
          <span>{t("auth.profile")}</span>
        </button>
      </div>
    </header>
  );
};

export default MobileTopBar;
