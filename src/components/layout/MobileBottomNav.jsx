import React from "react";
import { CandlestickChart, List, Newspaper, Calendar, Bell } from "lucide-react";
import { useTranslation } from "../../i18n/LanguageContext";

export const MobileBottomNav = ({ activeTab, onSelectTab, alertsBadgeCount = 0 }) => {
  const { t } = useTranslation();

  const tabs = [
    { id: "watchlist", label: t("chart.navWatchlist"), icon: List },
    { id: "chart", label: t("chart.navChart"), icon: CandlestickChart },
    { id: "news", label: t("chart.navNews"), icon: Newspaper },
    { id: "calendar", label: t("chart.navCalendar"), icon: Calendar },
    { id: "alerts", label: t("chart.navAlerts"), icon: Bell, badge: alertsBadgeCount },
  ];

  return (
    <nav className="h-14 shrink-0 border-t border-border bg-card flex items-center justify-around px-1 z-20 pb-[env(safe-area-inset-bottom,0px)]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`flex flex-col items-center justify-center flex-1 py-1 relative transition-colors ${
              isActive ? "text-primary font-medium" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <div className="relative">
              <Icon size={20} />
              {Boolean(tab.badge) && tab.badge > 0 && (
                <span className="absolute -top-1 -right-2 bg-destructive text-destructive-foreground text-[10px] font-bold px-1 min-w-[14px] h-[14px] rounded-full flex items-center justify-center leading-none">
                  {tab.badge}
                </span>
              )}
            </div>
            <span className="text-[11px] mt-0.5">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default MobileBottomNav;
