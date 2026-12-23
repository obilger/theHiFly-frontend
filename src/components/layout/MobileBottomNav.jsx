import React from "react";
import { CandlestickChart, List, Newspaper, Calendar, Bell } from "lucide-react";
import { useTranslation } from "../../i18n/LanguageContext";

export const MobileBottomNav = ({ activeTab, onSelectTab, alertsBadgeCount = 0, nativeAppearance = false }) => {
  const { t } = useTranslation();

  const tabs = [
    { id: "watchlist", label: t("chart.navWatchlist"), icon: List },
    { id: "chart", label: t("chart.navChart"), icon: CandlestickChart },
    { id: "news", label: t("chart.navNews"), icon: Newspaper },
    { id: "calendar", label: t("chart.navCalendar"), icon: Calendar },
    { id: "alerts", label: t("chart.navAlerts"), icon: Bell, badge: alertsBadgeCount },
  ];

  return (
    <nav data-testid="mobile-bottom-nav" className="h-[64px] w-full w-[min(430px,calc(100vw-34px))] shrink-0 flex items-center justify-between gap-2 px-4">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={nativeAppearance && isActive ? "page" : undefined}
            onClick={() => onSelectTab(tab.id)}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center py-1 relative transition-colors ${ 
              isActive ? "text-primary font-medium" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <div className="relative" data-mobile-nav-icon>
              <Icon size={23} strokeWidth={2.2} />
              {Boolean(tab.badge) && tab.badge > 0 && (
                <span className="absolute -top-1 -right-2 bg-destructive text-destructive-foreground text-[10px] font-bold px-1 min-w-[14px] h-[14px] rounded-full flex items-center justify-center leading-none">
                  {tab.badge}
                </span>
              )}
            </div>
            <span className="text-[12px] mt-0.5" data-mobile-nav-label>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default MobileBottomNav;
