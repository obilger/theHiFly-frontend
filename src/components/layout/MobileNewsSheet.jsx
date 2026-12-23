import { safeArticleUrl } from "@/lib/safeArticleUrl";
import React from "react";
import {
  ExternalLink,
  Newspaper,
  Calendar,
  Layers,
  Globe,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { openExternalUrl } from "@/lib/nativeBridge";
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

    return pub.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch (_) {
    return "";
  }
}

export const MobileNewsSheet = ({ item, open, onOpenChange, onSelectSymbol, fontSize = "14", nativeAppearance = false, theme }) => {
  const { t } = useTranslation();

  if (!item) return null;

  const articleUrl = safeArticleUrl(item.link);
  const handleOpenExternal = () => {
    if (articleUrl) {
      // Close sheet immediately so returning from external browser leaves user on news list
      if (onOpenChange) {
        onOpenChange(false);
      }
      void openExternalUrl(articleUrl);
    }
  };

  const handleSymbolClick = (sym) => {
    if (onSelectSymbol) {
      onSelectSymbol(sym);
      onOpenChange(false);
    }
  };

  const hasLink = Boolean(articleUrl);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[85vh] p-0 flex flex-col bg-card border-t border-border rounded-t-2xl overflow-hidden shadow-2xl"
        data-testid="mobile-news-sheet"
        data-native-mobile-sheet={nativeAppearance ? "true" : undefined}
        data-native-mobile-theme={nativeAppearance ? theme : undefined}
        data-font-scale
        style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 14 }}
      >
        {/* Header */}
        <SheetHeader data-mobile-news-header className="px-4 py-3 border-b border-border shrink-0 text-left bg-muted/20">
          <div className="flex items-center gap-2 pr-6">
            <div className="w-8 h-8 rounded-lg bg-[#2962ff]/10 text-[#2962ff] grid place-items-center shrink-0">
              <Newspaper size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-sm font-semibold truncate text-foreground">
                {item.source || t("news.title")}
              </SheetTitle>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                {item.published_at && (
                  <span className="flex items-center gap-1">
                    <Calendar size={11} />
                    <time dateTime={item.published_at}>{formatTimeAgo(item.published_at, t)}</time>
                  </span>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto tv-scroll p-4 gap-3.5 bg-background">
          {/* Article Title */}
          <h2 data-mobile-news-title className="text-base font-bold text-foreground leading-snug">
            {item.title}
          </h2>

          {/* Related Symbols Chips */}
          {item.related_symbols && item.related_symbols.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
                <Layers size={11} />
                {t("news.relatedSymbols")}:
              </span>
              {item.related_symbols.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleSymbolClick(sym)}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted hover:bg-[#2962ff]/20 hover:text-[#2962ff] text-foreground border border-border/60 transition-colors"
                >
                  {sym}
                </button>
              ))}
            </div>
          )}

          {/* Summary / Lead Paragraph */}
          {item.summary && (
            <div data-mobile-news-summary className="p-3.5 rounded-lg bg-muted/30 border border-border/50 text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
              {item.summary}
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div data-mobile-news-footer className="p-3 border-t border-border bg-card shrink-0 flex items-center gap-2">
          {hasLink ? (
            <button
              type="button"
              data-testid="mobile-news-open-browser-btn"
              onClick={handleOpenExternal}
              className="flex-1 h-11 px-4 rounded-lg bg-[#2962ff] hover:bg-[#1e4bd8] text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <Globe size={16} />
              <span>{t("news.readFullArticle")}</span>
              <ExternalLink size={14} className="opacity-80" />
            </button>
          ) : (
            <div className="text-xs text-muted-foreground text-center w-full py-2">
              {t("news.noLinkAvailable")}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileNewsSheet;
