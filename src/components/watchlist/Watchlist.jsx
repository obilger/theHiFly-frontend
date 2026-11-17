import { useTranslation } from "@/i18n/LanguageContext";
import { useState, useRef } from "react";
import { ChevronDown, ChevronRight, FolderPlus, FolderOutput, GripVertical, ListPlus, Pencil, Plus, Trash2, X, Clock, Bell } from "lucide-react";
import { WatchlistSwitcher } from "./WatchlistSwitcher";
import { displaySymbol, fmtChange, fmtPct, fmtPrice } from "@/lib/format";
import { C } from "@/lib/chartTheme";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const FONT_SIZE_MAP = {
  "10": { rowText: "text-[10px]", headerText: "text-[9px]", rowHeight: "h-[26px]" },
  "11": { rowText: "text-[11px]", headerText: "text-[10px]", rowHeight: "h-[30px]" },
  "12": { rowText: "text-[12px]", headerText: "text-[11px]", rowHeight: "h-[32px]" },
  "13": { rowText: "text-[13px]", headerText: "text-[12px]", rowHeight: "h-[34px]" },
  "14": { rowText: "text-[14px]", headerText: "text-[13px]", rowHeight: "h-[38px]" },
  "16": { rowText: "text-[16px]", headerText: "text-[14px]", rowHeight: "h-[44px]" },
  // Backwards compatibility for legacy stored values
  small: { rowText: "text-[10px]", headerText: "text-[9px]", rowHeight: "h-[26px]" },
  normal: { rowText: "text-[11px]", headerText: "text-[10px]", rowHeight: "h-[30px]" },
  large: { rowText: "text-[12px]", headerText: "text-[11px]", rowHeight: "h-[32px]" },
  xlarge: { rowText: "text-[13px]", headerText: "text-[12px]", rowHeight: "h-[34px]" },
};

const DEFAULT_COL_WIDTHS = {
  symbol: 32,
  last: 22,
  chg: 22,
  chgPct: 24,
  extPct: 24,
};

const Row = ({
  symbol,
  quote,
  active,
  onSelect,
  onRemove,
  dnd,
  section,
  index,
  onAddSection,
  onAddSymbol,
  onAddToList,
  onMoveToList,
  onAddAlert,
  onOpenMobileActions,
  isMobile = false,
  otherLists,
  showExtHours,
  gridColsStyle,
  fontSize = "11",
}) => {
  const regUp = (quote?.change ?? 0) >= 0;
  const regColor = quote?.change == null ? "#787b86" : regUp ? C.up : C.down;

  const isStockOrEtf = quote?.type === "EQUITY" || quote?.type === "ETF";
  // Extended hours data applies during PRE, POST, and CLOSED states (outside REGULAR session)
  const isExtSession = quote?.marketState !== "REGULAR";
  const extSessionPct = quote?.extSessionChangePercent ?? quote?.extChangePercent;
  const extSessionChg = quote?.extSessionChange ?? quote?.extChange;
  const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;
  const extUp = (extSessionChg ?? 0) >= 0;
  const extColor = extSessionChg == null ? "#787b86" : extUp ? C.up : C.down;

  const isDragging = dnd.dragging === symbol;
  const isOver = dnd.over?.symbol === symbol;

  const fontStyle = FONT_SIZE_MAP[fontSize] || FONT_SIZE_MAP.normal;
  const { t } = useTranslation();

  const longPressTimerRef = useRef(null);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const isLongPressTriggeredRef = useRef(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e) => {
    if (!isMobile) return;
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    isLongPressTriggeredRef.current = false;
    clearLongPressTimer();

    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(50);
        } catch (_) {}
      }
      if (onOpenMobileActions) {
        onOpenMobileActions({ symbol, section, index, quote });
      }
    }, 500);
  };

  const handleTouchMove = (e) => {
    if (!longPressTimerRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPressTimer();
    }
  };

  const handleTouchEnd = () => {
    clearLongPressTimer();
  };

  const handleClick = (e) => {
    if (isLongPressTriggeredRef.current) {
      isLongPressTriggeredRef.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onSelect(symbol);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger disabled={isMobile}>
        <div
          role="button"
          tabIndex={0}
          draggable={!isMobile}
          data-testid={`watchlist-row-${symbol}`}
          onClick={handleClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onKeyDown={(e) => e.key === "Enter" && onSelect(symbol)}
          onDragStart={(e) => {
            if (isMobile) return;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", symbol);
            dnd.start(symbol);
          }}
          onDragEnd={dnd.end}
          onDragOver={(e) => {
            if (isMobile) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            const rect = e.currentTarget.getBoundingClientRect();
            const after = e.clientY - rect.top > rect.height / 2;
            dnd.setOver({ symbol, section, index: index + (after ? 1 : 0), after });
          }}
          onDrop={(e) => {
            if (isMobile) return;
            e.preventDefault();
            dnd.drop();
          }}
          data-symbol={symbol}
          data-section={section}
          data-index={index}
          style={{ gridTemplateColumns: gridColsStyle }}
          className={`group relative grid items-center ${fontStyle.rowHeight} px-2 ${fontStyle.rowText} cursor-pointer border-l-2 transition-colors ${
            active ? "bg-muted border-primary" : "border-transparent hover:bg-muted/50"
          } ${isDragging ? "opacity-40" : ""}`}
        >
          {isOver && (
            <span
              className={`absolute left-2 right-2 h-[2px] bg-[#2962ff] pointer-events-none z-20 ${
                dnd.over.after ? "bottom-0" : "top-0"
              }`}
              data-testid="dnd-indicator"
            />
          )}
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              data-testid={`watchlist-grip-${symbol}`}
              onTouchStart={(e) => {
                if (isMobile && dnd.touchStart) {
                  e.stopPropagation();
                  dnd.touchStart(symbol, section, index, e);
                }
              }}
              onTouchMove={(e) => {
                if (isMobile && dnd.touchMove) {
                  dnd.touchMove(e);
                }
              }}
              onTouchEnd={(e) => {
                if (isMobile && dnd.touchEnd) {
                  dnd.touchEnd(e);
                }
              }}
              onTouchCancel={(e) => {
                if (isMobile && dnd.touchEnd) {
                  dnd.touchEnd(e);
                }
              }}
              className={`-ml-1 shrink-0 p-1 flex items-center justify-center cursor-grab ${
                isMobile ? "touch-none opacity-80" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <GripVertical
                size={14}
                className="text-[#50535e] pointer-events-none"
              />
            </span>
            <span
              className="w-[6px] h-[6px] rounded-full shrink-0"
              style={{
                background: !quote || quote.price == null
                  ? "#787b86"
                  : quote.marketState === "REGULAR"
                  ? C.up
                  : "#e55229",
              }}
            />
            <span className="font-semibold text-foreground truncate">{displaySymbol(symbol)}</span>
          </div>
          <span className="text-right tabular-nums text-foreground truncate" data-testid={`watchlist-price-${symbol}`}>
            {quote ? fmtPrice(quote.price) : <span className="inline-block w-10 h-3 rounded bg-muted animate-pulse" />}
          </span>
          <span className="text-right tabular-nums truncate" style={{ color: regColor }}>
            {quote ? fmtChange(quote.change, quote.price) : ""}
          </span>
          <span className="text-right tabular-nums truncate" style={{ color: regColor }}>
            {quote ? fmtPct(quote.changePercent) : ""}
          </span>
          {showExtHours && (
            <span className="text-right tabular-nums truncate font-medium" style={{ color: extColor }}>
              {quote && hasExt ? fmtPct(extSessionPct) : ""}
            </span>
          )}
          <button
            type="button"
            data-testid={`watchlist-remove-${symbol}`}
            title={t("watchlist.remove")}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(symbol);
            }}
            className="opacity-0 group-hover:opacity-100 text-[#787b86] hover:text-[#f23645] grid place-items-center justify-self-end"
          >
            <X size={12} />
          </button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent
        className="w-56 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]"
        data-testid={`watchlist-row-context-menu-${symbol}`}
      >
        <ContextMenuItem
          onClick={() => onAddSection(undefined, section, index)}
          data-testid="context-menu-add-section"
          className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
        >
          <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => onAddSymbol(section, index + 1)}
          data-testid="context-menu-add-symbol"
          className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
        >
          <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
        </ContextMenuItem>
        {onAddAlert && (
          <ContextMenuItem
            onClick={() => onAddAlert(symbol, quote?.price)}
            data-testid="context-menu-add-alert"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <Bell size={14} className="mr-2" /> {t("alerts.createAlertOn")} {displaySymbol(symbol)}
          </ContextMenuItem>
        )}
        <ContextMenuSeparator className="bg-[#2a2e39]" />
        <ContextMenuSub>
          <ContextMenuSubTrigger
            data-testid="context-menu-add-to-list-trigger"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <ListPlus size={14} className="mr-2" /> {t("watchlist.addToAnotherList")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]"
            data-testid="context-menu-add-to-list-content"
          >
            {otherLists.length === 0 ? (
              <ContextMenuItem disabled className="text-[#787b86] text-[11px]">
                {t("watchlist.noOtherWatchlists")}
              </ContextMenuItem>
            ) : (
              otherLists.map((l) => (
                <ContextMenuItem
                  key={l.id}
                  onClick={() => onAddToList(symbol, l.id)}
                  data-testid={`context-menu-add-to-list-${l.id}`}
                  className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
                >
                  <span className="w-2 h-2 rounded-full mr-2 shrink-0" style={{ backgroundColor: l.color }} />
                  <span className="truncate">{l.name}</span>
                </ContextMenuItem>
              ))
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSub>
          <ContextMenuSubTrigger
            data-testid="context-menu-move-to-list-trigger"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <FolderOutput size={14} className="mr-2" /> {t("watchlist.moveToAnotherList")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]"
            data-testid="context-menu-move-to-list-content"
          >
            {otherLists.length === 0 ? (
              <ContextMenuItem disabled className="text-[#787b86] text-[11px]">
                {t("watchlist.noOtherWatchlists")}
              </ContextMenuItem>
            ) : (
              otherLists.map((l) => (
                <ContextMenuItem
                  key={l.id}
                  onClick={() => onMoveToList(symbol, l.id)}
                  data-testid={`context-menu-move-to-list-${l.id}`}
                  className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
                >
                  <span className="w-2 h-2 rounded-full mr-2 shrink-0" style={{ backgroundColor: l.color }} />
                  <span className="truncate">{l.name}</span>
                </ContextMenuItem>
              ))
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator className="bg-[#2a2e39]" />
        <ContextMenuItem
          onClick={() => onRemove(symbol)}
          data-testid="context-menu-remove-symbol"
          className="hover:bg-[#2a2e39] cursor-pointer text-[#f23645] focus:bg-[#2a2e39] focus:text-[#f23645]"
        >
          <Trash2 size={14} className="mr-2" /> {t("watchlist.remove")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};

const Section = ({
  section,
  quotes,
  active,
  onSelect,
  onRemove,
  dnd,
  onAddSection,
  onAddSymbol,
  onDeleteSection,
  onRenameSection,
  onAddToList,
  onMoveToList,
  onAddAlert,
  onOpenMobileActions,
  isMobile = false,
  otherLists,
  showExtHours,
  gridColsStyle,
  fontSize = "11",
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const isOver = dnd.over?.sectionHeader === section.title;
  const fontStyle = FONT_SIZE_MAP[fontSize] || FONT_SIZE_MAP["11"];

  return (
    <div
      data-testid={`watchlist-section-${section.title}`}
      onDragOver={(e) => {
        if (!section.symbols.length || !open) {
          e.preventDefault();
          dnd.setOver({ sectionHeader: section.title, section: section.title, index: null });
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dnd.drop();
      }}
    >
      <ContextMenu>
        <ContextMenuTrigger disabled={isMobile}>
          <div
            className={`group w-full flex items-center gap-1 px-2 h-7 ${fontStyle.headerText} font-semibold uppercase tracking-wider hover:text-foreground ${
              isOver ? "text-[#2962ff] bg-[#2962ff]/10" : "text-muted-foreground"
            }`}
            data-testid={`watchlist-section-header-${section.title}`}
          >
            <button
              type="button"
              onClick={() => setOpen(!open)}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                dnd.setOver({ sectionHeader: section.title, section: section.title, index: null });
              }}
              className="flex items-center gap-1 flex-1 min-w-0 text-left outline-none"
              data-testid={`watchlist-section-toggle-${section.title}`}
            >
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span className="truncate">{section.title}</span>
              <span className="ml-auto font-normal mr-1">{section.symbols.length}</span>
            </button>
            <button
              type="button"
              title={t("watchlist.deleteSection")}
              data-testid={`watchlist-delete-section-${section.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSection(section.title);
              }}
              className="opacity-0 group-hover:opacity-100 text-[#787b86] hover:text-[#f23645] grid place-items-center p-0.5 rounded"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent
          className="w-52 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]"
          data-testid={`watchlist-section-context-menu-${section.title}`}
        >
          <ContextMenuItem
            onClick={() => onAddSection(undefined, section.title, 0)}
            data-testid="context-menu-section-add-section"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
          </ContextMenuItem>
          <ContextMenuItem
            onClick={() => onAddSymbol(section.title)}
            data-testid="context-menu-section-add-symbol"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
          </ContextMenuItem>
          <ContextMenuItem
            onClick={() => {
              const newTitle = prompt(t("watchlist.renameSection"), section.title);
              if (newTitle && newTitle.trim() && onRenameSection) {
                onRenameSection(section.title, newTitle.trim());
              }
            }}
            data-testid="context-menu-rename-section"
            className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]"
          >
            <Pencil size={14} className="mr-2" /> {t("watchlist.renameSection").replace(":", "")}
          </ContextMenuItem>
          <ContextMenuSeparator className="bg-[#2a2e39]" />
          <ContextMenuItem
            onClick={() => onDeleteSection(section.title)}
            data-testid="context-menu-delete-section"
            className="hover:bg-[#2a2e39] cursor-pointer text-[#f23645] focus:bg-[#2a2e39] focus:text-[#f23645]"
          >
            <Trash2 size={14} className="mr-2" /> {t("watchlist.deleteSection")}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {open &&
        section.symbols.map((s, i) => (
          <Row
            key={s}
            symbol={s}
            quote={quotes[s]}
            active={active === s}
            onSelect={onSelect}
            onRemove={onRemove}
            dnd={dnd}
            section={section.title}
            index={i}
            onAddSection={onAddSection}
            onAddSymbol={onAddSymbol}
            onAddToList={onAddToList}
            onMoveToList={onMoveToList}
            onAddAlert={onAddAlert}
            onOpenMobileActions={onOpenMobileActions}
            isMobile={isMobile}
            otherLists={otherLists}
            showExtHours={showExtHours}
            gridColsStyle={gridColsStyle}
            fontSize={fontSize}
          />
        ))}
    </div>
  );
};

export const Watchlist = ({
  sections = [],
  quotes = {},
  active,
  onSelect,
  onRemove,
  onAdd,
  lists,
  onMoveSymbol,
  onMoveToList,
  onAddToList,
  onAddSection,
  onDeleteSection,
  onRenameSection,
  onAddAlert,
  isMobile = false,
  allLists = [],
  showExtHours = false,
  onToggleExtHours,
  fontSize = "11",
}) => {
  const { t } = useTranslation();
  const [mobileActionTarget, setMobileActionTarget] = useState(null);
  const [mobileSubMenu, setMobileSubMenu] = useState(null); // 'addToList' | 'moveToList' | null
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const [colWidths, setColWidths] = useState(() => {
    try {
      const stored = localStorage.getItem("tv-clone-watchlist-col-widths-v2");
      if (stored) return { ...DEFAULT_COL_WIDTHS, ...JSON.parse(stored) };
    } catch (_) {}
    return DEFAULT_COL_WIDTHS;
  });

  const headerRef = useRef(null);

  const handleResizeMouseDown = (leftCol, rightCol) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const headerEl = headerRef.current;
    if (!headerEl) return;
    const headerWidth = headerEl.getBoundingClientRect().width || 300;
    const startX = e.clientX;
    const startLeftWeight = colWidths[leftCol] || 20;
    const startRightWeight = colWidths[rightCol] || 20;
    const totalPairWeight = startLeftWeight + startRightWeight;

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const totalWeightsSum =
        (colWidths.symbol || 32) +
        (colWidths.last || 22) +
        (colWidths.chg || 22) +
        (colWidths.chgPct || 24) +
        (showExtHours ? colWidths.extPct || 24 : 0);
      const weightDelta = (deltaX / headerWidth) * totalWeightsSum;

      let newLeft = Math.max(10, startLeftWeight + weightDelta);
      let newRight = Math.max(10, startRightWeight - weightDelta);

      if (newLeft + newRight !== totalPairWeight) {
        newRight = Math.max(10, totalPairWeight - newLeft);
      }

      setColWidths((prev) => {
        const next = { ...prev, [leftCol]: newLeft, [rightCol]: newRight };
        try {
          localStorage.setItem("tv-clone-watchlist-col-widths-v2", JSON.stringify(next));
        } catch (_) {}
        return next;
      });
    };

    const handleMouseUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const gridColsStyle = showExtHours
    ? `${colWidths.symbol}fr ${colWidths.last}fr ${colWidths.chg}fr ${colWidths.chgPct}fr ${colWidths.extPct}fr 18px`
    : `${colWidths.symbol}fr ${colWidths.last}fr ${colWidths.chg}fr ${colWidths.chgPct}fr 18px`;

  const fontStyle = FONT_SIZE_MAP[fontSize] || FONT_SIZE_MAP["11"];
  const otherLists = (allLists || []).filter((l) => l.id !== lists?.active?.id);

  const touchDndStateRef = useRef({
    symbol: null,
    section: null,
    index: null,
    overTarget: null,
  });

  const dnd = {
    dragging,
    over,
    start: setDragging,
    setOver: (o) => {
      touchDndStateRef.current.overTarget = o;
      setOver((prev) =>
        prev && prev.symbol === o.symbol && prev.after === o.after && prev.sectionHeader === o.sectionHeader
          ? prev
          : o
      );
    },
    end: () => {
      setDragging(null);
      setOver(null);
      touchDndStateRef.current = { symbol: null, section: null, index: null, overTarget: null };
    },
    drop: () => {
      const activeDragging = dragging || touchDndStateRef.current.symbol;
      const activeOver = over || touchDndStateRef.current.overTarget;
      if (activeDragging && activeOver && activeOver.section !== undefined) {
        const fromIdx = sections.find((s) => s.title === activeOver.section)?.symbols.indexOf(activeDragging) ?? -1;
        let idx = activeOver.index;
        if (idx != null && fromIdx !== -1 && fromIdx < idx) idx -= 1;
        onMoveSymbol(activeDragging, activeOver.section, idx);
      }
      setDragging(null);
      setOver(null);
      touchDndStateRef.current = { symbol: null, section: null, index: null, overTarget: null };
    },
    touchStart: (sym, sec, idx, e) => {
      touchDndStateRef.current = {
        symbol: sym,
        section: sec,
        index: idx,
        overTarget: null,
      };
      setDragging(sym);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(30);
        } catch (_) {}
      }
    },
    touchMove: (e) => {
      const touch = e.touches[0];
      if (!touch) return;
      const el = document.elementFromPoint(touch.clientX, touch.clientY);
      const rowEl = el?.closest("[data-symbol]");
      if (rowEl) {
        const targetSym = rowEl.getAttribute("data-symbol");
        const targetSec = rowEl.getAttribute("data-section") ?? "";
        const targetIdx = parseInt(rowEl.getAttribute("data-index"), 10);
        const rect = rowEl.getBoundingClientRect();
        const after = touch.clientY - rect.top > rect.height / 2;
        const newOver = {
          symbol: targetSym,
          section: targetSec,
          index: targetIdx + (after ? 1 : 0),
          after,
        };
        dnd.setOver(newOver);
      }
    },
    touchEnd: (e) => {
      dnd.drop();
    },
  };

  return (
    <div className="flex flex-col min-h-0 flex-1 select-none bg-background text-foreground" data-testid="watchlist">
      <div className="relative shrink-0">
        <WatchlistSwitcher
          {...lists}
          dragging={dragging}
          onDropToList={(listId) => {
            if (dragging) onMoveToList(dragging, listId);
            dnd.end();
          }}
        />
        <button
          type="button"
          data-testid="watchlist-add-button"
          title={t("watchlist.addSymbol")}
          onClick={() => onAdd()}
          className="absolute right-2 top-[5px] w-7 h-7 rounded grid place-items-center text-foreground hover:bg-muted"
        >
          <Plus size={16} />
        </button>
      </div>
      <div
        ref={headerRef}
        style={{ gridTemplateColumns: gridColsStyle }}
        className={`grid px-2 h-6 items-center ${fontStyle.headerText} font-medium text-muted-foreground border-b border-border`}
      >
        <div className="relative flex items-center justify-between min-w-0 pr-1 h-full">
          <div className="flex items-center gap-1.5 min-w-0">
            <span>Symbol</span>
            {!showExtHours && onToggleExtHours && (
              <button
                type="button"
                onClick={onToggleExtHours}
                title={t("watchlist.addExtColumn")}
                className="px-1 py-0.5 rounded text-[8px] font-semibold flex items-center gap-0.5 bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
              >
                <Clock size={9} />
                <span>+EXT</span>
              </button>
            )}
          </div>
          <div
            onMouseDown={handleResizeMouseDown("symbol", "last")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeSymbol")}
          />
        </div>

        <div className="relative flex items-center justify-end min-w-0 px-1 h-full">
          <span className="text-right truncate">Last</span>
          <div
            onMouseDown={handleResizeMouseDown("last", "chg")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeLast")}
          />
        </div>

        <div className="relative flex items-center justify-end min-w-0 px-1 h-full">
          <span className="text-right truncate">Chg</span>
          <div
            onMouseDown={handleResizeMouseDown("chg", "chgPct")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeChg")}
          />
        </div>

        <div className="relative flex items-center justify-end min-w-0 px-1 h-full">
          <span className="text-right truncate">Chg %</span>
          {showExtHours && (
            <div
              onMouseDown={handleResizeMouseDown("chgPct", "extPct")}
              className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
              title={t("watchlist.dragResizeChgPct")}
            />
          )}
        </div>

        {showExtHours && (
          <div className="flex items-center justify-end gap-0.5 min-w-0 px-1 h-full">
            <span className="text-right text-[#2962ff] font-semibold truncate">Ext %</span>
            {onToggleExtHours && (
              <button
                type="button"
                onClick={onToggleExtHours}
                title={t("watchlist.hideExtColumn")}
                className="px-0.5 py-0.2 rounded bg-[#2962ff] text-white text-[8px] font-semibold shrink-0 hover:bg-[#1e51e6]"
              >
                <Clock size={9} />
              </button>
            )}
          </div>
        )}
        <span />
      </div>
      <ContextMenu>
        <ContextMenuTrigger disabled={isMobile} className="flex-1 flex flex-col min-h-0">
          <div
            className="flex-1 overflow-y-auto tv-scroll"
            data-testid="watchlist-container"
            onContextMenu={(e) => {
              if (isMobile) e.preventDefault();
            }}
          >
            {!sections.some((s) => s.symbols.length) && (
              <div className="p-6 text-center text-[12px] text-[#787b86]" data-testid="watchlist-empty">
                Empty list. Click + to add a symbol.
              </div>
            )}
            {sections.map((sec, secIdx) => (
              sec.title ? (
                <Section
                  key={sec.title || `sec-${secIdx}`}
                  section={sec}
                  quotes={quotes}
                  active={active}
                  onSelect={onSelect}
                  onRemove={onRemove}
                  dnd={dnd}
                  onAddSection={onAddSection}
                  onAddSymbol={onAdd}
                  onDeleteSection={onDeleteSection}
                  onRenameSection={onRenameSection}
                  onAddToList={onAddToList}
                  onMoveToList={onMoveToList}
                  onAddAlert={onAddAlert}
                  onOpenMobileActions={setMobileActionTarget}
                  isMobile={isMobile}
                  otherLists={otherLists}
                  showExtHours={showExtHours}
                  gridColsStyle={gridColsStyle}
                  fontSize={fontSize}
                />
              ) : (
                <div key={`unsectioned-${secIdx}`} data-testid="watchlist-unsectioned">
                  {sec.symbols.map((s, i) => (
                    <Row
                      key={s}
                      symbol={s}
                      quote={quotes[s]}
                      active={active === s}
                      onSelect={onSelect}
                      onRemove={onRemove}
                      dnd={dnd}
                      section=""
                      index={i}
                      onAddSection={onAddSection}
                      onAddSymbol={onAdd}
                      onAddToList={onAddToList}
                      onMoveToList={onMoveToList}
                      onAddAlert={onAddAlert}
                      onOpenMobileActions={setMobileActionTarget}
                      isMobile={isMobile}
                      otherLists={otherLists}
                      showExtHours={showExtHours}
                      gridColsStyle={gridColsStyle}
                      fontSize={fontSize}
                    />
                  ))}
                </div>
              )
            ))}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]" data-testid="watchlist-main-context-menu">
          <ContextMenuItem onClick={() => onAddSection()} className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]">
            <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => onAdd()} className="hover:bg-[#2a2e39] cursor-pointer focus:bg-[#2a2e39] focus:text-[#d1d4dc]">
            <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Mobile Action Bottom Sheet for Long Press */}
      {isMobile && (
        <Sheet
          open={Boolean(mobileActionTarget)}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setMobileActionTarget(null);
              setMobileSubMenu(null);
            }
          }}
        >
          <SheetContent
            side="bottom"
            className="p-0 bg-card border-t border-border rounded-t-2xl overflow-hidden max-h-[85vh] flex flex-col"
            data-testid="mobile-watchlist-action-sheet"
          >
            <SheetHeader className="px-5 py-3.5 border-b border-border text-left">
              <SheetTitle className="text-base font-semibold flex items-center justify-between">
                <span>{mobileActionTarget ? displaySymbol(mobileActionTarget.symbol) : ""}</span>
                {mobileActionTarget?.quote?.price != null && (
                  <span className="text-xs font-normal tabular-nums text-muted-foreground">
                    {fmtPrice(mobileActionTarget.quote.price)}
                  </span>
                )}
              </SheetTitle>
            </SheetHeader>

            <div className="p-2 flex flex-col gap-1 overflow-y-auto">
              {!mobileSubMenu && (
                <>
                  <button
                    type="button"
                    data-testid="mobile-action-add-symbol"
                    onClick={() => {
                      const { section, index } = mobileActionTarget;
                      setMobileActionTarget(null);
                      onAdd(section, index + 1);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                  >
                    <Plus size={18} className="text-primary shrink-0" />
                    <span>{t("watchlist.addSymbol")}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="mobile-action-add-section"
                    onClick={() => {
                      const { section, index } = mobileActionTarget;
                      setMobileActionTarget(null);
                      onAddSection(undefined, section, index);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                  >
                    <FolderPlus size={18} className="text-muted-foreground shrink-0" />
                    <span>{t("watchlist.addSection")}</span>
                  </button>

                  {onAddAlert && (
                    <button
                      type="button"
                      data-testid="mobile-action-add-alert"
                      onClick={() => {
                        const { symbol, quote } = mobileActionTarget;
                        setMobileActionTarget(null);
                        onAddAlert(symbol, quote?.price);
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                    >
                      <Bell size={18} className="text-muted-foreground shrink-0" />
                      <span>{t("alerts.createAlertOn")} {displaySymbol(mobileActionTarget?.symbol)}</span>
                    </button>
                  )}

                  {otherLists.length > 0 && (
                    <>
                      <button
                        type="button"
                        data-testid="mobile-action-add-to-list-trigger"
                        onClick={() => setMobileSubMenu("addToList")}
                        className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <ListPlus size={18} className="text-muted-foreground shrink-0" />
                          <span>{t("watchlist.addToAnotherList")}</span>
                        </div>
                        <ChevronRight size={16} className="text-muted-foreground" />
                      </button>

                      <button
                        type="button"
                        data-testid="mobile-action-move-to-list-trigger"
                        onClick={() => setMobileSubMenu("moveToList")}
                        className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <FolderOutput size={18} className="text-muted-foreground shrink-0" />
                          <span>{t("watchlist.moveToAnotherList")}</span>
                        </div>
                        <ChevronRight size={16} className="text-muted-foreground" />
                      </button>
                    </>
                  )}

                  <div className="h-px bg-border my-1" />

                  <button
                    type="button"
                    data-testid="mobile-action-remove-symbol"
                    onClick={() => {
                      const sym = mobileActionTarget.symbol;
                      setMobileActionTarget(null);
                      onRemove(sym);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-destructive hover:bg-destructive/10 active:bg-destructive/20 text-left transition-colors font-medium"
                  >
                    <Trash2 size={18} className="text-destructive shrink-0" />
                    <span>{t("watchlist.remove")}</span>
                  </button>
                </>
              )}

              {mobileSubMenu === "addToList" && (
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => setMobileSubMenu(null)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide hover:text-foreground"
                  >
                    <span>&larr;</span> <span>{t("watchlist.addToAnotherList")}</span>
                  </button>
                  {otherLists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      data-testid={`mobile-action-add-to-list-${l.id}`}
                      onClick={() => {
                        const sym = mobileActionTarget.symbol;
                        setMobileActionTarget(null);
                        setMobileSubMenu(null);
                        onAddToList(sym, l.id);
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                      <span className="truncate">{l.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {mobileSubMenu === "moveToList" && (
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => setMobileSubMenu(null)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide hover:text-foreground"
                  >
                    <span>&larr;</span> <span>{t("watchlist.moveToAnotherList")}</span>
                  </button>
                  {otherLists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      data-testid={`mobile-action-move-to-list-${l.id}`}
                      onClick={() => {
                        const sym = mobileActionTarget.symbol;
                        setMobileActionTarget(null);
                        setMobileSubMenu(null);
                        onMoveToList(sym, l.id);
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                      <span className="truncate">{l.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
};
