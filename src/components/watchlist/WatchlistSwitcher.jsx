import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/i18n/LanguageContext";

export const WatchlistSwitcher = ({ lists, active, onSelect, onAddSymbol, onCreate, onRename, onDelete, dragging, onDropToList, compact = false, hideSelector = false, isMobile = false, desktopWeb = false }) => {
  const { t } = useTranslation();

  const selector = !hideSelector && <div className={`h-[38px] flex items-center px-2 ${isMobile ? "w-fit max-w-full border-0" : "border-b border-border"}`}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" data-testid="watchlist-menu-button" className="w-fit max-w-full flex items-center gap-2 h-8 px-1.5 rounded hover:bg-accent transition-colors min-w-0 border-0">
              <span className="w-4 h-4 rounded-full shrink-0 border-[3px]" style={{ backgroundColor: "transparent", borderColor: active.color }} />
              <span className="text-[16px] font-semibold text-foreground truncate max-w-[180px]" data-testid="watchlist-active-name">{active.name}</span>
              <ChevronDown size={14} className="text-muted-foreground shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-64 bg-popover border-border text-popover-foreground" data-testid="watchlist-menu">
            <div className="px-2 py-1.5 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">{t("watchlist.myWatchlists")}</div>
            {lists.map((l) => (
              <DropdownMenuItem
                key={l.id}
                data-testid={`watchlist-menu-item-${l.id}`}
                onSelect={() => onSelect(l.id)}
                className={`flex items-center gap-2 text-[13px] cursor-pointer focus:bg-accent focus:text-popover-foreground ${l.id === active.id ? "text-primary" : ""}`}
              >
                <span className={`w-4 h-4 rounded-full shrink-0 transition-colors ${l.id === active.id ? "border-[3px]" : "border-2"}`} style={{ backgroundColor: "transparent", borderColor: l.color }} />
                <span className="flex-1 truncate">{l.name}</span>
                <span className="text-[11px] text-muted-foreground">{l.sections.reduce((n, s) => n + s.symbols.length, 0)}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem data-testid="watchlist-menu-create" onSelect={onCreate} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-accent focus:text-popover-foreground">
              <Plus size={14} /> {t("watchlist.createNewList")}
            </DropdownMenuItem>
            <DropdownMenuItem data-testid="watchlist-menu-rename" onSelect={onRename} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-accent focus:text-popover-foreground">
              <Pencil size={14} /> {t("watchlist.renameColor")}
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="watchlist-menu-delete"
              disabled={lists.length <= 1}
              onSelect={onDelete}
              className="flex items-center gap-2 text-[13px] cursor-pointer text-destructive focus:bg-accent focus:text-destructive"
            >
              <Trash2 size={14} /> {t("watchlist.deleteList")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {desktopWeb && <button type="button" data-testid="watchlist-add-button" title={t("watchlist.addSymbol")} aria-label={t("watchlist.addSymbol")} onClick={onAddSymbol} className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded hover:bg-accent focus-visible:outline focus-visible:outline-ring">
          <Plus size={16} aria-hidden="true" />
        </button>}
      </div>;
  const shortcuts = !compact && <div className={`flex items-center gap-2 px-3 h-[44px] ${isMobile ? "relative z-50 w-full max-w-full bg-card/55 backdrop-blur-xl border-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "border-b border-border overflow-x-auto tv-scroll"}`} style={isMobile ? { scrollbarWidth: "none", msOverflowStyle: "none" } : undefined} data-testid="watchlist-shortcuts">
        {lists.map((l) => {
          const isActive = l.id === active.id;
          return (
            <button
              key={l.id}
              type="button"
              title={l.name}
              aria-label={desktopWeb ? l.name : undefined}
              aria-pressed={desktopWeb ? isActive : undefined}
              data-testid={`watchlist-shortcut-${l.id}`}
              onClick={() => onSelect(l.id)}
              onDoubleClick={desktopWeb && !dragging ? () => {
                if (!isActive) onSelect(l.id);
                onRename?.();
              } : undefined}
              onDragOver={(e) => {
                if (dragging && !isActive) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  e.currentTarget.classList.add("ring-2", "ring-[#2962ff]", "scale-110");
                }
              }}
              onDragLeave={(e) => e.currentTarget.classList.remove("ring-2", "ring-[#2962ff]", "scale-110")}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove("ring-2", "ring-[#2962ff]", "scale-110");
                if (!isActive) onDropToList(l.id);
              }}
              className={`${isMobile ? "h-8 min-w-[58px] px-3 rounded-full bg-white dark:bg-card border-0 gap-2" : "w-8 h-8 rounded-full text-[13px]"} shrink-0 inline-flex items-center justify-center font-semibold ${isMobile ? "text-[13px]" : ""} transition-all whitespace-nowrap ${isMobile ? (isActive ? "text-foreground" : "text-muted-foreground") : ""} ${dragging && !isActive ? "animate-pulse" : ""} ${desktopWeb ? "relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring motion-reduce:animate-none motion-reduce:transition-none" : ""} ${desktopWeb && isActive ? "after:pointer-events-none after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:rounded-sm after:bg-foreground" : ""}`}
              style={
                isMobile
                  ? undefined
                  : desktopWeb
                    ? { color: l.color }
                    : isActive
                      ? { borderColor: l.color }
                      : { background: "transparent", borderColor: l.color, color: l.color }
              }
            >
              {isMobile ? (
                <>
                  <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                  <span>{l.name}</span>
                </>
              ) : (l.name?.trim()?.charAt(0)?.toUpperCase() || "?")}
            </button>
          );
        })}
        {!desktopWeb && <button type="button" title={t("watchlist.createNewList")} data-testid="watchlist-shortcut-add" onClick={onCreate} className="w-7 h-7 rounded shrink-0 grid place-items-center text-foreground hover:bg-muted transition-colors">
          <Plus size={16} />
        </button>}
      </div>;
  return (
    <div data-testid="watchlist-switcher">
      {desktopWeb ? shortcuts : selector}
      {desktopWeb ? selector : shortcuts}
    </div>
  );
};
