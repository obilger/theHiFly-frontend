import { openExternalUrl } from "@/lib/nativeBridge";
import React, { useState, useId } from "react";
import { Newspaper, RefreshCw, ExternalLink, Settings2, Check, Search, AlertCircle } from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/i18n/LanguageContext";

const ALL_CATEGORIES = [
  { id: "all", labelKey: "news.catAll", defaultVisible: true },
  { id: "stocks", labelKey: "news.catStocks", defaultVisible: true },
  { id: "us", labelKey: "news.catUs", defaultVisible: true },
  { id: "france", labelKey: "news.catFrance", defaultVisible: true },
  { id: "germany", labelKey: "news.catGermany", defaultVisible: true },
  { id: "europe", labelKey: "news.catEurope", defaultVisible: true },
  { id: "uk", labelKey: "news.catUk", defaultVisible: false },
  { id: "japan", labelKey: "news.catJapan", defaultVisible: false },
  { id: "china", labelKey: "news.catChina", defaultVisible: false },
  { id: "canada", labelKey: "news.catCanada", defaultVisible: false },
  { id: "australia", labelKey: "news.catAustralia", defaultVisible: false },
  { id: "india", labelKey: "news.catIndia", defaultVisible: false },
  { id: "switzerland", labelKey: "news.catSwitzerland", defaultVisible: false },
  { id: "italy", labelKey: "news.catItaly", defaultVisible: false },
  { id: "spain", labelKey: "news.catSpain", defaultVisible: false },
  { id: "netherlands", labelKey: "news.catNetherlands", defaultVisible: false },
  { id: "brazil", labelKey: "news.catBrazil", defaultVisible: false },
  { id: "crypto", labelKey: "news.catCrypto", defaultVisible: true },
  { id: "forex", labelKey: "news.catForex", defaultVisible: true },
];

const STORAGE_KEY = "hifly_visible_news_categories";

function getInitialVisibleCategories() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return ALL_CATEGORIES.filter((c) => c.defaultVisible).map((c) => c.id);
}

function formatTimeAgo(dateStr, t) {
  if (!dateStr) return "";
  try {
    const pub = new Date(dateStr);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - pub.getTime()) / 1000);

    if (diffSec < 60) return t("news.justNow");
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return t("news.minsAgo", { n: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t("news.hoursAgo", { n: hours });
    const days = Math.floor(hours / 24);
    if (days < 7) return t("news.daysAgo", { n: days });

    return pub.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch (_) {
    return "";
  }
}

const NewsCard = ({ item, onSelectNews }) => {
  const { t } = useTranslation();

  const handleClick = () => {
    if (onSelectNews) {
      onSelectNews(item);
    } else if (item.link) {
      void openExternalUrl(item.link);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      data-testid={`news-item-${item.id}`}
      onClick={handleClick}
      onKeyDown={(e) => e.key === "Enter" && handleClick()}
      className="group p-3 border-b border-border hover:bg-muted/40 transition-colors flex flex-col gap-1.5 cursor-pointer"
    >
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="font-semibold text-[#2962ff] truncate">{item.source || t("news.title")}</span>
        <div className="flex items-center gap-1 shrink-0">
          <time dateTime={item.published_at}>{formatTimeAgo(item.published_at, t)}</time>
          <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 text-foreground transition-opacity" />
        </div>
      </div>

      <h3 className="text-xs font-medium leading-snug text-foreground group-hover:text-[#2962ff] transition-colors line-clamp-2">
        {item.title}
      </h3>

      {item.summary && (
        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
          {item.summary}
        </p>
      )}

      {item.related_symbols && item.related_symbols.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap mt-0.5">
          {item.related_symbols.slice(0, 4).map((sym) => (
            <span
              key={sym}
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
            >
              {sym}
            </span>
          ))}
        </div>
      )}
    </article>
  );
};

export const NewsPanel = ({ symbol, onSelectNews, fontSize = "14", mobileBottomNavClearance = false }) => {
  const { t } = useTranslation();
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [visibleCatIds, setVisibleCatIds] = useState(getInitialVisibleCategories);
  const filterCatId = useId();

  const { news, loading, refresh } = useNews(symbol, category);

  const toggleCategory = (catId) => {
    setVisibleCatIds((prev) => {
      let updated;
      if (prev.includes(catId)) {
        if (prev.length <= 1) return prev;
        updated = prev.filter((id) => id !== catId);
      } else {
        updated = [...prev, catId];
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
  };

  const displayedCategories = ALL_CATEGORIES.filter((c) => visibleCatIds.includes(c.id));

  const filteredNews = search.trim()
    ? news.filter(
        (n) =>
          n.title.toLowerCase().includes(search.toLowerCase()) ||
          (n.summary && n.summary.toLowerCase().includes(search.toLowerCase())) ||
          (n.source && n.source.toLowerCase().includes(search.toLowerCase()))
      )
    : news;

  return (
    <div className="flex flex-col min-h-0 flex-1 bg-background text-foreground" data-testid="news-panel" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
      {/* Top Header */}
      <div className="h-[38px] shrink-0 flex items-center px-2 gap-1.5 border-b border-border bg-card/55 backdrop-blur-xl">
        <Newspaper size={16} className="text-[#2962ff]" />
        <span className="text-[13px] font-semibold text-foreground flex-1">{t("news.title")}</span>

        {/* Filter Configuration Popover Button */}
        <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="news-filter-settings-button"
              title={t("news.customizeFilters")}
              className={`w-7 h-7 rounded grid place-items-center transition-colors ${
                settingsOpen ? "bg-[#2962ff]/20 text-[#2962ff]" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Settings2 size={15} />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={4}
            className="w-64 p-3 bg-card border-border text-foreground shadow-xl z-50 text-xs"
            data-testid="news-filter-popover"
          >
            <div className="flex items-center justify-between border-b border-border pb-2 mb-2 font-semibold text-xs">
              <span>{t("news.configureMarkets")}</span>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto tv-scroll pr-1">
              {ALL_CATEGORIES.map((cat) => {
                const isChecked = visibleCatIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-muted/60 transition-colors text-left"
                  >
                    <span className={isChecked ? "font-medium text-foreground" : "text-muted-foreground"}>
                      {t(cat.labelKey)}
                    </span>
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                        isChecked ? "bg-[#2962ff] border-[#2962ff] text-white" : "border-muted-foreground/40 bg-background"
                      }`}
                    >
                      {isChecked && <Check size={11} strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        {/* Refresh News Button */}
        <button
          type="button"
          data-testid="news-refresh-button"
          title={t("news.refreshNews")}
          onClick={refresh}
          disabled={loading}
          className="w-7 h-7 rounded grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Multi-line Wrapped Category Filter Tabs */}
      <div className="px-2 py-2 border-b border-border flex flex-wrap gap-1 bg-background/50 shrink-0" data-testid="news-categories">
        {displayedCategories.map((c) => {
          const isActive = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              data-testid={`news-cat-${c.id}`}
              onClick={() => setCategory(c.id)}
              className={`h-6 px-2.5 rounded-full text-[11px] font-medium transition-colors shrink-0 ${
                isActive
                  ? "bg-[#2962ff] text-white font-semibold"
                  : "bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(c.labelKey)}
            </button>
          );
        })}
      </div>

      {/* Search Input Filter */}
      <div className="px-2 py-1.5 border-b border-border shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            id={filterCatId}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("news.searchPlaceholder")}
            className="w-full h-7 pl-8 pr-2 rounded bg-background border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2962ff]"
          />
        </div>
      </div>

      {/* News Feed List */}
      <div className={`flex-1 overflow-y-auto tv-scroll ${mobileBottomNavClearance ? "pb-[calc(132px+env(safe-area-inset-bottom,0px))]" : ""}`} data-testid="news-list">
        {loading && !news.length ? (
          <div className="p-6 text-center text-xs text-muted-foreground space-y-2">
            <RefreshCw size={18} className="animate-spin mx-auto text-[#2962ff]" />
          </div>
        ) : !filteredNews.length ? (
          <div className="p-8 text-center text-xs text-muted-foreground flex flex-col items-center gap-2" data-testid="news-empty">
            <AlertCircle size={20} className="opacity-40" />
            <span>{t("news.noNews")}</span>
          </div>
        ) : (
          filteredNews.map((item) => (
            <NewsCard key={item.id} item={item} onSelectNews={onSelectNews} />
          ))
        )}
      </div>
    </div>
  );
};

export default NewsPanel;
