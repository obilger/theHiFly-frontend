import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/i18n/LanguageContext";

export const WatchlistSwitcher = ({ lists, active, onSelect, onCreate, onRename, onDelete, dragging, onDropToList }) => {
  const { t } = useTranslation();

  return (
    <div data-testid="watchlist-switcher">
      <div className="h-[38px] flex items-center px-2 border-b border-[#2a2e39]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" data-testid="watchlist-menu-button" className="flex items-center gap-2 h-8 px-1.5 rounded hover:bg-[#2a2e39] transition-colors min-w-0">
              <span className="w-3.5 h-3.5 rounded-full shrink-0 border-2" style={{ backgroundColor: active.color, borderColor: active.color }} />
              <span className="text-[14px] font-semibold text-[#d1d4dc] truncate max-w-[180px]" data-testid="watchlist-active-name">{active.name}</span>
              <ChevronDown size={14} className="text-[#787b86] shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-64 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]" data-testid="watchlist-menu">
            <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#787b86]">{t("watchlist.myWatchlists")}</div>
            {lists.map((l) => (
              <DropdownMenuItem
                key={l.id}
                data-testid={`watchlist-menu-item-${l.id}`}
                onSelect={() => onSelect(l.id)}
                className={`flex items-center gap-2 text-[13px] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc] ${l.id === active.id ? "text-[#2962ff]" : ""}`}
              >
                <span className="w-3.5 h-3.5 rounded-full shrink-0 border-2 transition-colors" style={{ backgroundColor: l.id === active.id ? l.color : "transparent", borderColor: l.color }} />
                <span className="flex-1 truncate">{l.name}</span>
                <span className="text-[11px] text-[#787b86]">{l.sections.reduce((n, s) => n + s.symbols.length, 0)}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator className="bg-[#2a2e39]" />
            <DropdownMenuItem data-testid="watchlist-menu-create" onSelect={onCreate} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]">
              <Plus size={14} /> {t("watchlist.createNewList")}
            </DropdownMenuItem>
            <DropdownMenuItem data-testid="watchlist-menu-rename" onSelect={onRename} className="flex items-center gap-2 text-[13px] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]">
              <Pencil size={14} /> {t("watchlist.renameColor")}
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="watchlist-menu-delete"
              disabled={lists.length <= 1}
              onSelect={onDelete}
              className="flex items-center gap-2 text-[13px] cursor-pointer text-[#f23645] focus:bg-[#2a2e39] focus:text-[#f23645]"
            >
              <Trash2 size={14} /> {t("watchlist.deleteList")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-2 px-3 h-11 border-b border-[#2a2e39] overflow-x-auto tv-scroll" data-testid="watchlist-shortcuts">
        {lists.map((l) => {
          const isActive = l.id === active.id;
          return (
            <button
              key={l.id}
              type="button"
              title={l.name}
              data-testid={`watchlist-shortcut-${l.id}`}
              onClick={() => onSelect(l.id)}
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
              className={`w-7 h-7 rounded-full shrink-0 grid place-items-center text-[12px] font-semibold border-2 transition-all hover:scale-105 ${dragging && !isActive ? "animate-pulse border-dashed" : ""}`}
              style={
                isActive
                  ? { background: l.color, borderColor: l.color, color: "#131722" }
                  : { background: "transparent", borderColor: l.color, color: l.color }
              }
            >
              {l.name.trim().charAt(0).toUpperCase()}
            </button>
          );
        })}
        <button type="button" title={t("watchlist.createNewList")} data-testid="watchlist-shortcut-add" onClick={onCreate} className="w-7 h-7 rounded-full shrink-0 grid place-items-center border border-dashed border-[#363a45] text-[#787b86] hover:text-[#d1d4dc] hover:border-[#787b86] transition-colors">
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
};
