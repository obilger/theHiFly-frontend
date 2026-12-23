import { openExternalUrl } from "@/lib/nativeBridge";
import { ExternalLink, Newspaper } from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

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

export const SymbolNews = ({ symbol, onSelectNews, fontSize = "14", reducedMotion = false }) => {
  const { news, loading } = useNews(symbol, "active");
  const { t } = useTranslation();
  const topNews = news.slice(0, 4);

  const handleClick = (item) => {
    if (onSelectNews) {
      onSelectNews(item);
    } else if (item.link) {
      void openExternalUrl(item.link);
    }
  };

  if (loading && !news.length) {
    return (
      <div className="shrink-0 border-t border-border p-3 space-y-2" data-testid="symbol-news" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#d1d4dc]">
          <Newspaper size={14} className="text-[#2962ff]" />
          <span>{t("watchlist.headlines")}</span>
        </div>
        <div className={`animate-pulse space-y-2 py-1 ${reducedMotion ? "motion-reduce:animate-none" : ""}`}>
          <div className="h-3 bg-[#2a2e39] rounded w-3/4" />
          <div className="h-3 bg-[#2a2e39] rounded w-full" />
        </div>
      </div>
    );
  }

  if (!topNews.length) {
    return (
      <div className="shrink-0 border-t border-border p-4 text-center text-xs text-muted-foreground" data-testid="symbol-news-empty" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
        {t("news.noNews")}
      </div>
    );
  }

  return (
    <div className="shrink-0 border-t border-border p-3 space-y-2.5 bg-background text-foreground" data-testid="symbol-news" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
          <Newspaper size={14} className="text-[#2962ff]" />
          <span>{t("watchlist.headlines")} · {displaySymbol(symbol)}</span>
        </div>
      </div>

      <div className="space-y-2">
        {topNews.map((item) => (
          <article
            key={item.id}
            role="button"
            tabIndex={0}
            data-testid={`symbol-news-item-${item.id}`}
            onClick={() => handleClick(item)}
            onKeyDown={(e) => e.key === "Enter" && handleClick(item)}
            className="group cursor-pointer p-1.5 rounded hover:bg-muted/50 transition-colors flex flex-col gap-0.5"
          >
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-semibold text-[#2962ff] truncate">{item.source || t("news.title")}</span>
              <div className="flex items-center gap-1 shrink-0">
                <time dateTime={item.published_at}>{formatTimeAgo(item.published_at, t)}</time>
                <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 text-foreground transition-opacity" />
              </div>
            </div>
            <h4 className="text-xs font-medium leading-snug text-foreground group-hover:text-[#2962ff] transition-colors line-clamp-2">
              {item.title}
            </h4>
          </article>
        ))}
      </div>
    </div>
  );
};
