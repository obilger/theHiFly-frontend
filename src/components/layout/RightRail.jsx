import { AlarmClock, Calendar, List, Newspaper } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";
import { AccountMenu } from "@/components/auth/AccountMenu";

const ITEMS = [
  { id: "watchlist", Icon: List, label: "chart.navWatchlist" },
  { id: "alerts", Icon: AlarmClock, label: "chart.navAlerts" },
  { id: "news", Icon: Newspaper, label: "chart.navNews" },
  { id: "calendar", Icon: Calendar, label: "chart.navCalendar" },
];

export const RightRail = ({
  active,
  desktopWeb = false,
  onSelect,
  badges = {},
  onOpenAuth,
  theme,
  onToggleTheme,
  fontSize,
  onFontSizeChange,
  subStatus,
  onOpenPaywall,
  onCheckStatus,
}) => {
  const { t } = useTranslation();
  return (
  <aside className="w-[46px] shrink-0 border-l border-border bg-background flex flex-col items-center py-1 gap-0.5" data-testid="right-rail">
    <div className="w-9 h-9 grid place-items-center mb-0.5">
      <AccountMenu
        onOpenAuth={onOpenAuth}
        theme={theme}
        onToggleTheme={onToggleTheme}
        fontSize={fontSize}
        onFontSizeChange={onFontSizeChange}
        subStatus={subStatus}
        onOpenPaywall={onOpenPaywall}
        onCheckStatus={onCheckStatus}
        triggerVariant="icon"
      />
    </div>

    {ITEMS.map(({ id, Icon, label }) => (
      <button
        key={id}
        type="button"
        title={t(label)}
        aria-label={t(label)}
        aria-pressed={desktopWeb ? active === id : undefined}
        data-testid={`rail-${id}`}
        onClick={() => onSelect(id)}
        className={`relative w-9 h-9 rounded grid place-items-center transition-colors ${desktopWeb ? "web-rail-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" : ""} ${active === id ? "text-[#2962ff] bg-[#2962ff]/10" : "text-foreground hover:bg-muted"}`}
      >
        <span className="relative">
          <Icon size={18} />
          {badges[id] > 0 && (
            <span data-testid={`rail-badge-${id}`} className="absolute -top-2 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#ff9800] text-black text-[10px] font-bold grid place-items-center">
              {badges[id]}
            </span>
          )}
        </span>
      </button>
    ))}
  </aside>
  );
};
