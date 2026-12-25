import { ListNameDialog } from "./ListNameDialog";
import { useTranslation } from "@/i18n/LanguageContext";
import { useState, useRef, useEffect } from "react";
import { ArrowDown, ChevronDown, ChevronRight, FolderPlus, FolderOutput, ListPlus, Pencil, Plus, Search, Trash2, Bell } from "lucide-react";
import { WatchlistSwitcher } from "./WatchlistSwitcher";
import { useWatchlistPullToRefresh } from "./useWatchlistPullToRefresh";
import { displaySymbol, fmtChange, fmtPct, fmtPrice } from "@/lib/format";
import { C } from "@/lib/chartTheme";
import { isNativeMobileApp, triggerNativeHaptic } from "@/lib/nativeBridge";
import { MarketStatusBadge } from "./MarketStatusBadge";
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

function PullRefreshContent({ enabled, contentRef, indicatorRef, refresh, refreshing, t, children }) {
  if (!enabled) return children;
  return (
    <div className="relative">
      <button type="button" className="sr-only focus:not-sr-only" onClick={refresh} disabled={refreshing}>
        {t("watchlist.refreshAction")}
      </button>
      <span role="status" className="sr-only">{refreshing ? t("watchlist.refreshing") : ""}</span>
      <div
        ref={indicatorRef}
        aria-hidden="true"
        data-testid="watchlist-pull-hint"
        className="group pointer-events-none absolute inset-x-0 top-0 h-0 overflow-hidden"
      >
        <div className="flex min-h-8 items-center justify-center gap-2 px-3 text-center text-xs text-muted-foreground">
          <ArrowDown size={16} className="shrink-0 group-data-[armed=true]:rotate-180" />
          <span className="group-data-[armed=true]:hidden">{t("watchlist.pullToRefreshHint")}</span>
          <span className="hidden group-data-[armed=true]:inline">{t("watchlist.releaseToRefreshHint")}</span>
        </div>
      </div>
      <div ref={contentRef} className="transition-transform duration-200 motion-reduce:transition-none">
        {children}
      </div>
    </div>
  );
}

const FONT_SIZE_MAP = {
  "10": { rowText: "text-[10px]", headerText: "text-[9px]", rowHeight: "h-[21px]" },
  "11": { rowText: "text-[11px]", headerText: "text-[10px]", rowHeight: "h-[24px]" },
  "12": { rowText: "text-[12px]", headerText: "text-[11px]", rowHeight: "h-[26px]" },
  "13": { rowText: "text-[13px]", headerText: "text-[12px]", rowHeight: "h-[28px]" },
  "14": { rowText: "text-[14px]", headerText: "text-[13px]", rowHeight: "h-[31px]" },
  "16": { rowText: "text-[16px]", headerText: "text-[14px]", rowHeight: "h-[36px]" },
  // Backwards compatibility for legacy stored values
  small: { rowText: "text-[10px]", headerText: "text-[9px]", rowHeight: "h-[21px]" },
  normal: { rowText: "text-[11px]", headerText: "text-[10px]", rowHeight: "h-[24px]" },
  large: { rowText: "text-[12px]", headerText: "text-[11px]", rowHeight: "h-[26px]" },
  xlarge: { rowText: "text-[13px]", headerText: "text-[12px]", rowHeight: "h-[28px]" },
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
  const current = active && !isMobile && !isNativeMobileApp();
  const regUp = (quote?.changePercent ?? 0) >= 0;
  const regColor = quote?.changePercent == null ? "#787b86" : regUp ? C.up : C.down;
  const isStockOrEtf = quote?.type === "EQUITY" || quote?.type === "ETF";
  // Only PRE and POST are actual extended trading sessions; CLOSED is not.
  const isExtSession = quote?.marketState === "PRE" || quote?.marketState === "POST";
  const extSessionPct = quote?.extSessionChangePercent ?? quote?.extChangePercent;
  const extSessionChg = quote?.extSessionChange ?? quote?.extChange;
  const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;
  const extUp = (extSessionChg ?? extSessionPct ?? 0) >= 0;
  const extColor = extSessionChg == null ? "#787b86" : extUp ? C.up : C.down;

  const isDragging = dnd.dragging === symbol;
  const isOver = dnd.over?.symbol === symbol;

  const fontStyle = FONT_SIZE_MAP[fontSize] || FONT_SIZE_MAP.normal;
  const { t } = useTranslation();

  const longPressTimerRef = useRef(null);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const lastTouchYRef = useRef(0);
  const isScrollingRef = useRef(false);
  const swipeStartOffsetRef = useRef(0);
  const swipeActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const isLongPressTriggeredRef = useRef(false);
  const deleteHapticTriggeredRef = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const SWIPE_REVEAL_WIDTH = 72;
  const SWIPE_DELETE_THRESHOLD = 120;
  // Add resistance only inside the native app; desktop and mobile web keep their existing feel.
  const SWIPE_RESISTANCE = isNativeMobileApp() ? 0.7 : 1;

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e) => {
    if (!isMobile) return;
    const touch = e.touches[0];
    // React clears SyntheticEvent.currentTarget after the handler returns.
    // Keep the DOM node itself for the delayed long-press callback.
    const rowElement = e.currentTarget;
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    lastTouchYRef.current = touch.clientY;
    isScrollingRef.current = false;
    swipeStartOffsetRef.current = swipeOffset;
    swipeActiveRef.current = false;
    isLongPressTriggeredRef.current = false;
    deleteHapticTriggeredRef.current = false;
    clearLongPressTimer();

    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      suppressClickRef.current = true;
      triggerNativeHaptic();
      // Start reordering and show the action sheet as soon as the long press is recognized.
      dnd.touchStart?.(symbol, section, index);
      const rowRect = rowElement.getBoundingClientRect();
      onOpenMobileActions?.({
        symbol, section, index, quote,
        anchorRect: {
          top: rowRect.top,
          bottom: rowRect.bottom,
          left: rowRect.left,
          right: rowRect.right,
          height: rowRect.height,
        },
        placement: rowRect.top + rowRect.height / 2 > window.innerHeight / 2 ? "above" : "below",
      });
    }, 500);
  };

  const handleTouchMove = (e) => {
    if (!isMobile || !e?.touches?.[0]) return;
    const touch = e.touches[0];
    if (dnd.dragging === symbol) {
      // The contextual menu is useful while the row is held still, but must
      // disappear as soon as the user starts moving the row.
      onOpenMobileActions?.(null);
      e.preventDefault();
      setDragOffset({
        x: touch.clientX - touchStartPosRef.current.x,
        y: touch.clientY - touchStartPosRef.current.y,
      });
      dnd.touchMove?.(e);
      return;
    }

    const dx = touch.clientX - touchStartPosRef.current.x;
    const deltaY = touch.clientY - lastTouchYRef.current;
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    lastTouchYRef.current = touch.clientY;

    // Cancel long press as soon as the finger moves; vertical scrolling is
    // handled centrally by the actual scroll container below.
    if (Math.abs(dx) > 8 || dy > 4) clearLongPressTimer();
    if (dy > 4 && dy > Math.abs(dx)) {
      isScrollingRef.current = true;
      return;
    }

    if (dx < -8 || (swipeStartOffsetRef.current > 0 && dx < 8)) {
      swipeActiveRef.current = true;
      suppressClickRef.current = true;
      const nextOffset = Math.max(
        0,
        Math.min(SWIPE_REVEAL_WIDTH + 48, swipeStartOffsetRef.current - dx * SWIPE_RESISTANCE)
      );
      // Give one short haptic confirmation when the delete gesture reaches halfway.
      if (
        isNativeMobileApp() &&
        nextOffset >= SWIPE_DELETE_THRESHOLD / 2 &&
        !deleteHapticTriggeredRef.current
      ) {
        deleteHapticTriggeredRef.current = true;
        triggerNativeHaptic();
      }
      setSwipeOffset(nextOffset);
    } else if (dx > 8 && swipeStartOffsetRef.current > 0) {
      swipeActiveRef.current = true;
      suppressClickRef.current = true;
      setSwipeOffset(Math.max(0, swipeStartOffsetRef.current - dx * SWIPE_RESISTANCE));
    }
  };

  const handleTouchEnd = (e) => {
    clearLongPressTimer();
    if (!isMobile) return;

    if (dnd.dragging === symbol) {
      dnd.touchEnd?.(e);
      setDragOffset({ x: 0, y: 0 });
      swipeActiveRef.current = false;
      isScrollingRef.current = false;
      setSwipeOffset(0);
      return;
    }

    if (isScrollingRef.current) {
      isScrollingRef.current = false;
      swipeActiveRef.current = false;
      setSwipeOffset(0);
      return;
    }

    // Releasing the finger always closes the revealed delete action,
    // including when the browser provides no changedTouches entry.
    const wasSwiping = swipeActiveRef.current;
    const touch = e?.changedTouches?.[0];
    const totalOffset = wasSwiping && touch
      ? Math.max(0, Math.min(
          SWIPE_REVEAL_WIDTH + 48,
          swipeStartOffsetRef.current - (touch.clientX - touchStartPosRef.current.x) * SWIPE_RESISTANCE
        ))
      : 0;

    swipeActiveRef.current = false;
    deleteHapticTriggeredRef.current = false;
    setSwipeOffset(0);

    // Only a deliberate full swipe (the delete threshold) removes the symbol.
    if (wasSwiping && totalOffset >= SWIPE_DELETE_THRESHOLD) onRemove(symbol);
  };

  const handleTouchCancel = () => {
    clearLongPressTimer();
    swipeActiveRef.current = false;
    isScrollingRef.current = false;
    deleteHapticTriggeredRef.current = false;
    setSwipeOffset(0);
    setDragOffset({ x: 0, y: 0 });
  };

  const handleClick = (e) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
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
          aria-current={current || undefined}
          draggable={!isMobile}
          data-testid={`watchlist-row-${symbol}`}
          onClick={handleClick}
          onContextMenu={(e) => { if (isMobile) { e.preventDefault(); e.stopPropagation(); } }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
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
          style={{
            touchAction: isMobile ? "pan-y" : undefined,
            WebkitTouchCallout: isMobile ? "none" : undefined,
            WebkitUserSelect: isMobile ? "none" : undefined,
            transform: isMobile && isDragging ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` : undefined,
            zIndex: isMobile && isDragging ? 40 : undefined,
            pointerEvents: isMobile && isDragging ? "none" : undefined,
            marginBottom: isMobile ? `${Number.parseInt(fontStyle.rowText.match(/\d+/)?.[0] || "11", 10) / 2}px` : undefined,
          }}
          className={`group relative block overflow-hidden ${isMobile ? "" : fontStyle.rowHeight} ${fontStyle.rowText} cursor-pointer border-l-2 ${
            "border-transparent hover:bg-muted/50"
          } ${isDragging ? "opacity-90 shadow-lg ring-1 ring-primary/40" : ""}`}
        >
          {isMobile && (
            <button
              type="button"
              data-testid={`watchlist-remove-${symbol}`}
              title={t("watchlist.remove")}
              aria-label={t("watchlist.remove")}
              onClick={(e) => {
                e.stopPropagation();
                setSwipeOffset(0);
                onRemove(symbol);
              }}
              className="absolute inset-y-0 right-0 w-[120px] grid place-items-center bg-[#f23645] text-white"
            >
              <Trash2 size={20} />
            </button>
          )}
          <div
            className={`relative z-10 grid items-center px-2 border-l-2 transition-transform ${isMobile ? "" : "h-full"} ${
              swipeActiveRef.current ? "duration-0" : "duration-300"
            } ${current ? "bg-primary/10 border-primary" : "bg-background border-transparent"}` }
            style={{
              gridTemplateColumns: gridColsStyle,
              transform: isMobile ? `translateX(-${swipeOffset}px)` : undefined,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
          {isOver && (
            <span
              className={`absolute left-2 right-2 h-[2px] bg-[#2962ff] pointer-events-none z-20 ${dnd.over.after ? "bottom-0" : "top-0"}`}
              data-testid="dnd-indicator"
            />
          )}
          {isMobile ? (
            <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] items-center min-w-0 gap-x-2 leading-tight" style={{ gridTemplateRows: hasExt ? "repeat(3, min-content)" : "repeat(2, min-content)", alignContent: "start", rowGap: "2px" }}>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-foreground truncate">{displaySymbol(symbol)}</span>
                <MarketStatusBadge quote={quote} symbol={symbol} isMobile />
              </div>
              <span className="text-right tabular-nums text-foreground whitespace-nowrap font-semibold" data-testid={`watchlist-price-${symbol}`}>
                {quote ? fmtPrice(quote.price) : <span className="inline-block w-10 h-3 rounded bg-muted animate-pulse" />}
              </span>
              <span
                className={`min-w-0 truncate ${isNativeMobileApp() ? "text-[#9298a5]" : "text-foreground"}`}
                style={isNativeMobileApp() ? {
                  fontSize: `${Math.max(9, Number.parseInt(fontStyle.rowText.match(/\d+/)?.[0] || "11", 10) - 1)}px`,
                } : undefined}
              >
                {quote?.name || ""}
              </span>
              <span className="justify-self-end text-right tabular-nums rounded px-1.5 py-0.5 text-white font-normal whitespace-nowrap" style={{ backgroundColor: regUp ? C.up : C.down }}>
                {quote?.changePercent != null ? fmtPct(quote.changePercent) : ""}
              </span>
              {hasExt && (
                <span data-testid={`watchlist-ext-pct-${symbol}`} className="col-span-2 justify-self-end text-right tabular-nums font-normal whitespace-nowrap" style={{ color: extColor }}>
                  {fmtPct(extSessionPct)}
                </span>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-foreground truncate">{displaySymbol(symbol)}</span>
                <MarketStatusBadge quote={quote} symbol={symbol} />
              </div>
              <span className="text-right tabular-nums text-foreground truncate" data-testid={`watchlist-price-${symbol}`}>
                {quote ? fmtPrice(quote.price) : <span className="inline-block w-10 h-3 rounded bg-muted animate-pulse" />}
              </span>
              <span className="text-right tabular-nums truncate" style={{ color: regColor }}>{quote ? fmtChange(quote.change, quote.price) : ""}</span>
              <span className="text-right tabular-nums truncate" style={{ color: regColor }}>{quote ? fmtPct(quote.changePercent) : ""}</span>
              {showExtHours && (
                <span className="text-right tabular-nums truncate font-medium" style={{ color: extColor }}>
                  {quote && hasExt ? fmtPct(extSessionPct) : ""}
                </span>
              )}
              <button type="button" data-testid={`watchlist-remove-${symbol}`} title={t("watchlist.remove")} aria-label={t("watchlist.remove")} onClick={(e) => { e.stopPropagation(); onRemove(symbol); }} className={`opacity-0 group-hover:opacity-100 text-[#787b86] hover:text-[#f23645] grid place-items-center justify-self-end ${!isNativeMobileApp() ? "focus-visible:opacity-100 focus-visible:outline focus-visible:outline-ring" : ""}`}>
                <Trash2 size={14} />
              </button>
            </>
          )}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent
        className="w-56 bg-popover text-popover-foreground border-border text-[13px]"
        data-testid={`watchlist-row-context-menu-${symbol}`}
      >
        <ContextMenuItem
          onClick={() => onAddSection(undefined, section, index)}
          data-testid="context-menu-add-section"
          className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
        >
          <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => onAddSymbol(section, index + 1)}
          data-testid="context-menu-add-symbol"
          className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
        >
          <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
        </ContextMenuItem>
        {onAddAlert && (
          <ContextMenuItem
            onClick={() => onAddAlert(symbol, quote?.price)}
            data-testid="context-menu-add-alert"
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <Bell size={14} className="mr-2" /> {t("alerts.createAlertOn")} {displaySymbol(symbol)}
          </ContextMenuItem>
        )}
        <ContextMenuSeparator className="bg-border" />
        <ContextMenuSub>
          <ContextMenuSubTrigger
            data-testid="context-menu-add-to-list-trigger"
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <ListPlus size={14} className="mr-2" /> {t("watchlist.addToAnotherList")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            className="w-48 bg-popover text-popover-foreground border-border text-[13px]"
            data-testid="context-menu-add-to-list-content"
          >
            {otherLists.length === 0 ? (
              <ContextMenuItem disabled className="text-muted-foreground text-[13px]">
                {t("watchlist.noOtherWatchlists")}
              </ContextMenuItem>
            ) : (
              otherLists.map((l) => (
                <ContextMenuItem
                  key={l.id}
                  onClick={() => onAddToList(symbol, l.id)}
                  data-testid={`context-menu-add-to-list-${l.id}`}
                  className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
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
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <FolderOutput size={14} className="mr-2" /> {t("watchlist.moveToAnotherList")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent
            className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] text-[13px]"
            data-testid="context-menu-move-to-list-content"
          >
            {otherLists.length === 0 ? (
              <ContextMenuItem disabled className="text-muted-foreground text-[13px]">
                {t("watchlist.noOtherWatchlists")}
              </ContextMenuItem>
            ) : (
              otherLists.map((l) => (
                <ContextMenuItem
                  key={l.id}
                  onClick={() => onMoveToList(symbol, l.id)}
                  data-testid={`context-menu-move-to-list-${l.id}`}
                  className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
                >
                  <span className="w-2 h-2 rounded-full mr-2 shrink-0" style={{ backgroundColor: l.color }} />
                  <span className="truncate">{l.name}</span>
                </ContextMenuItem>
              ))
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator className="bg-border" />
        <ContextMenuItem
          onClick={() => onRemove(symbol)}
          data-testid="context-menu-remove-symbol"
          className="text-[13px] hover:bg-[#2a2e39] cursor-pointer text-[#f23645] focus:bg-[#2a2e39] focus:text-[#f23645]"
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
  onOpenMobileSectionActions,
  isMobile = false,
  otherLists,
  showExtHours,
  gridColsStyle,
  fontSize = "11",
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const accessibleDesktop = !isMobile && !isNativeMobileApp();
  const [renaming, setRenaming] = useState(false);
  const renameSection = () => { if (onRenameSection) setRenaming(true); };
  const sectionLongPressTimerRef = useRef(null);
  const sectionTouchStartRef = useRef({ x: 0, y: 0 });
  const sectionLongPressTriggeredRef = useRef(false);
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
            className={`group w-full flex items-center gap-1 px-2 h-7 ${isMobile ? fontStyle.rowText : fontStyle.headerText} font-semibold uppercase tracking-wider hover:text-foreground ${
              isOver ? "text-[#2962ff] bg-[#2962ff]/10" : "text-muted-foreground"
            }`}
            data-testid={`watchlist-section-header-${section.title}`}
            onTouchStart={(e) => {
              if (!isMobile) return;
              const touch = e.touches[0];
              sectionTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
              sectionLongPressTriggeredRef.current = false;
              const headerElement = e.currentTarget;
              clearTimeout(sectionLongPressTimerRef.current);
              sectionLongPressTimerRef.current = setTimeout(() => {
                sectionLongPressTriggeredRef.current = true;
                triggerNativeHaptic();
                const rect = headerElement.getBoundingClientRect();
                onOpenMobileSectionActions?.({
                  title: section.title,
                  anchorRect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                  placement: rect.top + rect.height / 2 > window.innerHeight / 2 ? "above" : "below",
                });
              }, 500);
            }}
            onTouchMove={(e) => {
              if (!sectionLongPressTimerRef.current) return;
              const touch = e.touches[0];
              if (Math.abs(touch.clientX - sectionTouchStartRef.current.x) > 10 ||
                  Math.abs(touch.clientY - sectionTouchStartRef.current.y) > 10) {
                clearTimeout(sectionLongPressTimerRef.current);
                sectionLongPressTimerRef.current = null;
              }
            }}
            onTouchEnd={() => {
              clearTimeout(sectionLongPressTimerRef.current);
              sectionLongPressTimerRef.current = null;
            }}
            onTouchCancel={() => {
              clearTimeout(sectionLongPressTimerRef.current);
              sectionLongPressTimerRef.current = null;
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                if (sectionLongPressTriggeredRef.current) {
                  sectionLongPressTriggeredRef.current = false;
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                setOpen(!open);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                dnd.setOver({ sectionHeader: section.title, section: section.title, index: null });
              }}
              className={`flex items-center gap-1 flex-1 min-w-0 text-left outline-none ${accessibleDesktop ? "web-section-label rounded focus-visible:outline focus-visible:outline-ring" : ""}`}
              aria-expanded={accessibleDesktop ? open : undefined}
              style={accessibleDesktop ? { "--section-label-size": `${Number.parseInt(fontStyle.headerText.match(/\d+/)?.[0] || "10", 10)}px` } : undefined}
              data-testid={`watchlist-section-toggle-${section.title}`}
            >
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span className="truncate" onDoubleClick={accessibleDesktop ? renameSection : undefined}>{section.title}</span>
            </button>
            <button
              type="button"
              title={t("watchlist.deleteSection")}
              aria-label={accessibleDesktop ? t("watchlist.deleteSection") : undefined}
              data-testid={`watchlist-delete-section-${section.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSection(section.title);
              }}
              className={`opacity-0 group-hover:opacity-100 text-[#787b86] hover:text-[#f23645] grid place-items-center p-0.5 rounded ${accessibleDesktop ? "focus-visible:opacity-100 focus-visible:outline focus-visible:outline-ring" : ""}`}
            >
              <Trash2 size={12} />
            </button>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent
          className="w-52 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] text-[13px]"
          data-testid={`watchlist-section-context-menu-${section.title}`}
        >
          <ContextMenuItem
            onClick={() => onAddSection(undefined, section.title, 0)}
            data-testid="context-menu-section-add-section"
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
          </ContextMenuItem>
          <ContextMenuItem
            onClick={() => onAddSymbol(section.title)}
            data-testid="context-menu-section-add-symbol"
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
          </ContextMenuItem>
          <ContextMenuItem
            onClick={accessibleDesktop ? renameSection : () => {
              const newTitle = prompt(t("watchlist.renameSection"), section.title);
              if (newTitle && newTitle.trim() && onRenameSection) {
                onRenameSection(section.title, newTitle.trim());
              }
            }}
            data-testid="context-menu-rename-section"
            className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground"
          >
            <Pencil size={14} className="mr-2" /> {t("watchlist.renameSection").replace(":", "")}
          </ContextMenuItem>
          <ContextMenuSeparator className="bg-border" />
          <ContextMenuItem
            onClick={() => onDeleteSection(section.title)}
            data-testid="context-menu-delete-section"
            className="text-[13px] hover:bg-[#2a2e39] cursor-pointer text-[#f23645] focus:bg-[#2a2e39] focus:text-[#f23645]"
          >
            <Trash2 size={14} className="mr-2" /> {t("watchlist.deleteSection")}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {accessibleDesktop && renaming && (
        <ListNameDialog
          open
          mode="renameSection"
          sectionTitle={section.title}
          onOpenChange={setRenaming}
          onSubmit={(title) => onRenameSection(section.title, title)}
        />
      )}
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
  fontSize = "11",
  hideSwitcher = false,
  desktopWeb = false,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const showExtHours = !isMobile && sections.some((section) =>
    section.symbols.some((symbol) => {
      const quote = quotes[symbol];
      return (quote?.marketState === "PRE" || quote?.marketState === "POST") &&
        (quote?.extSessionChangePercent ?? quote?.extChangePercent) != null;
    })
  );
  const desktopAddBehavior = desktopWeb && !isMobile && !isNativeMobileApp();
  const isEmpty = !sections.some((section) => section.symbols.length);

  const handleHeaderAdd = () => {
    if (desktopAddBehavior && active) {
      const section = sections.find((item) => item.symbols.includes(active));
      if (section) {
        onAdd(section.title, section.symbols.indexOf(active) + 1);
        return;
      }
    }
    onAdd();
  };

  const handleEmptyListDoubleClick = (event) => {
    if (!desktopAddBehavior || !isEmpty || event.button !== 0) return;
    // Leave section toggles, renaming, contextual menus and other controls alone.
    if (!event.currentTarget.contains(event.target) ||
        event.target.closest?.("button, input, textarea, select, a, [role='button'], [role='menuitem'], [contenteditable='true']")) return;
    onAdd();
  };

  const [mobileActionTarget, setMobileActionTarget] = useState(null);
  const [mobileSectionActionTarget, setMobileSectionActionTarget] = useState(null);
  const [mobileSubMenu, setMobileSubMenu] = useState(null); // 'addToList' | 'moveToList' | null
  const handleMobileActionTarget = (target) => {
    setMobileActionTarget(target);
    if (target == null) setMobileSubMenu(null);
  };
  const [dragging, setDragging] = useState(null);
  const canPullToRefresh = isMobile && Boolean(onRefresh);
  const { scrollRef, contentRef, indicatorRef, refresh, refreshing } = useWatchlistPullToRefresh(
    canPullToRefresh ? onRefresh : undefined,
    Boolean(dragging || mobileActionTarget || mobileSectionActionTarget)
  );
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

  const removeColumnWidth = isMobile ? "44px" : "18px";
  const gridColsStyle = isMobile
    ? "minmax(0, 1fr) minmax(0, 1fr)"
    : showExtHours
      ? `${colWidths.symbol}fr ${colWidths.last}fr ${colWidths.chg}fr ${colWidths.chgPct}fr ${colWidths.extPct}fr ${removeColumnWidth}`
      : `${colWidths.symbol}fr ${colWidths.last}fr ${colWidths.chg}fr ${colWidths.chgPct}fr ${removeColumnWidth}`;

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
      // Haptics are triggered by the row's long-press handler through the native bridge.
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
    <div className={`relative flex flex-col min-h-0 flex-1 select-none ${isMobile ? "bg-transparent" : "bg-background"} text-foreground`} data-testid="watchlist">
      <div className={`${isMobile ? "absolute inset-x-0 top-[calc(3rem+env(safe-area-inset-top,0px))] z-50" : "sticky top-0 z-30 shrink-0 bg-background"}`}>
        <WatchlistSwitcher
          {...lists}
          hideSelector={hideSwitcher}
          onAddSymbol={handleHeaderAdd}
          isMobile={isMobile}
          desktopWeb={desktopWeb}
          dragging={dragging}
          onDropToList={(listId) => {
            if (dragging) onMoveToList(dragging, listId);
            dnd.end();
          }}
        />
        {!desktopWeb && !hideSwitcher && <button
          type="button"
          data-testid="watchlist-add-button"
          title={t("watchlist.addSymbol")}
          onClick={() => onAdd()}
          className="absolute right-2 top-[8px] w-7 h-7 rounded grid place-items-center text-foreground hover:bg-muted active:scale-95 transition-all"
        >
          <Search size={16} />
        </button>}
      </div>
      <div
        ref={headerRef}
        style={{ gridTemplateColumns: gridColsStyle }}
        className={`grid px-2 h-6 items-center ${fontStyle.headerText} font-medium text-muted-foreground border-b border-border ${isMobile ? "hidden" : ""}`}
      >
        <div className="relative flex items-center justify-between min-w-0 pr-1 h-full">
          <div className="flex items-center gap-1.5 min-w-0">
            <span>{t("watchlist.symbol")}</span>
          </div>
          <div
            onMouseDown={handleResizeMouseDown("symbol", "last")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeSymbol")}
          />
        </div>

        <div className="relative flex items-center justify-end min-w-0 px-1 h-full">
          <span className="text-right truncate">{t("watchlist.last")}</span>
          <div
            onMouseDown={handleResizeMouseDown("last", "chg")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeLast")}
          />
        </div>

        <div className="relative flex items-center justify-end min-w-0 px-1 h-full">
          <span className="text-right truncate">{t("watchlist.chg")}</span>
          <div
            onMouseDown={handleResizeMouseDown("chg", "chgPct")}
            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
            title={t("watchlist.dragResizeChg")}
          />
        </div>

        <div className="relative flex flex-col items-end justify-center min-w-0 px-1 h-full leading-tight">
          <span className="text-right truncate">{t("watchlist.chgPct")}</span>
          {isMobile && <span className="text-[9px]">{t("watchlist.extPct")}</span>}
          {showExtHours && !isMobile && (
            <div
              onMouseDown={handleResizeMouseDown("chgPct", "extPct")}
              className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-[#2962ff]/50 z-10 opacity-0 hover:opacity-100 transition-opacity"
              title={t("watchlist.dragResizeChgPct")}
            />
          )}
        </div>

        {showExtHours && !isMobile && (
          <div className="flex items-center justify-end min-w-0 px-1 h-full">
            <span className="text-right text-muted-foreground font-semibold truncate">{t("watchlist.extPct")}</span>
          </div>
        )}
        <span />
      </div>
      <ContextMenu>
        <ContextMenuTrigger disabled={isMobile} className="flex-1 flex flex-col min-h-0">
          <div
            className={`flex-1 min-h-0 basis-0 overflow-y-scroll ${isMobile ? "watchlist-no-scrollbar pt-[calc(108px+env(safe-area-inset-top,0px))] pb-3" : "tv-scroll"} ${canPullToRefresh ? "overscroll-y-contain" : ""}`}
            ref={scrollRef}
            aria-busy={canPullToRefresh ? refreshing : undefined}
            data-testid="watchlist-container"
            onDoubleClick={desktopAddBehavior ? handleEmptyListDoubleClick : undefined}
            onContextMenu={(e) => {
              if (isMobile) e.preventDefault();
            }}
          >
            <PullRefreshContent
              enabled={canPullToRefresh}
              contentRef={contentRef}
              indicatorRef={indicatorRef}
              refresh={refresh}
              refreshing={refreshing}
              t={t}
            >
            {isEmpty && (
              <div className={`p-6 text-center text-[12px] ${desktopWeb ? "text-muted-foreground" : "text-[#787b86]"}`} data-testid="watchlist-empty">
                {t("watchlist.emptySearchPlus")}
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
                  onOpenMobileActions={handleMobileActionTarget}
                  onOpenMobileSectionActions={setMobileSectionActionTarget}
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
            </PullRefreshContent>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-48 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] text-[13px]" data-testid="watchlist-main-context-menu">
          <ContextMenuItem onClick={() => onAddSection()} className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground">
            <FolderPlus size={14} className="mr-2" /> {t("watchlist.addSection")}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => onAdd()} className="text-[13px] hover:bg-accent hover:text-accent-foreground cursor-pointer focus:bg-accent focus:text-accent-foreground">
            <Plus size={14} className="mr-2" /> {t("watchlist.addSymbol")}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {isMobile && mobileSectionActionTarget && (
        <div className="fixed inset-0 z-[100] pointer-events-auto" data-testid="mobile-watchlist-section-action-modal-layer" onClick={() => setMobileSectionActionTarget(null)} onTouchStart={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
          <div
            role="dialog"
            aria-modal="false"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            aria-label={mobileSectionActionTarget.title}
            data-testid="mobile-watchlist-section-action-modal"
            className="fixed pointer-events-auto w-[min(280px,calc(100vw-24px))] bg-card border border-border rounded-xl shadow-2xl overflow-hidden"
            style={{
              left: Math.max(12, Math.min(
                mobileSectionActionTarget.anchorRect?.left ?? 12,
                window.innerWidth - Math.min(280, window.innerWidth - 24) - 12
              )),
              ...(mobileSectionActionTarget.placement === "above"
                ? { top: (mobileSectionActionTarget.anchorRect?.top ?? 100) - 8, transform: "translateY(-100%)" }
                : { top: (mobileSectionActionTarget.anchorRect?.bottom ?? 100) + 8 }),
              maxHeight: Math.max(120, Math.min(
                window.innerHeight * 0.6,
                mobileSectionActionTarget.placement === "above"
                  ? (mobileSectionActionTarget.anchorRect?.top ?? 100) - 16
                  : window.innerHeight - (mobileSectionActionTarget.anchorRect?.bottom ?? 100) - 16
              )),
            }}
          >
            <div className="px-4 py-3 border-b border-border text-[13px] font-semibold">
              {mobileSectionActionTarget.title}
            </div>
            <div className="p-2 flex flex-col gap-1">
              <button type="button" data-testid="mobile-section-action-rename" onClick={() => {
                const sectionTitle = mobileSectionActionTarget.title;
                setMobileSectionActionTarget(null);
                const newTitle = window.prompt(t("watchlist.renameSection"), sectionTitle);
                if (newTitle?.trim() && newTitle.trim() !== sectionTitle) onRenameSection(sectionTitle, newTitle.trim());
              }} className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted text-left">
                <Pencil size={18} className="text-muted-foreground" />
                <span>{t("watchlist.renameSection").replace(":", "")}</span>
              </button>
              <button type="button" data-testid="mobile-section-action-delete" onClick={() => {
                const sectionTitle = mobileSectionActionTarget.title;
                setMobileSectionActionTarget(null);
                onDeleteSection(sectionTitle);
              }} className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-destructive hover:bg-destructive/10 text-left font-medium">
                <Trash2 size={18} className="text-destructive" />
                <span>{t("watchlist.deleteSection")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual action modal: positioned next to the long-pressed row, never as a bottom sheet. */}
      {isMobile && mobileActionTarget && (
        <div className="fixed inset-0 z-[100] pointer-events-auto" data-testid="mobile-watchlist-action-modal-layer" onClick={() => handleMobileActionTarget(null)} onTouchStart={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
          <div
            role="dialog"
            aria-modal="false"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            aria-label={displaySymbol(mobileActionTarget.symbol)}
            data-testid="mobile-watchlist-action-modal"
            className="fixed pointer-events-auto w-[min(320px,calc(100vw-24px))] bg-card border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col"
            style={{
              left: Math.max(12, Math.min(
                mobileActionTarget.anchorRect?.left ?? 12,
                window.innerWidth - Math.min(320, window.innerWidth - 24) - 12
              )),
              ...(mobileActionTarget.placement === "above"
                ? { top: (mobileActionTarget.anchorRect?.top ?? 100) - 8, transform: "translateY(-100%)" }
                : { top: (mobileActionTarget.anchorRect?.bottom ?? 100) + 8 }),
              maxHeight: Math.max(160, Math.min(
                window.innerHeight * 0.6,
                mobileActionTarget.placement === "above"
                  ? (mobileActionTarget.anchorRect?.top ?? 100) - 16
                  : window.innerHeight - (mobileActionTarget.anchorRect?.bottom ?? 100) - 16
              )),
            }}
          >
            <div className="px-4 py-3 border-b border-border text-left">
              <div className="text-[13px] font-semibold flex items-center justify-between">
                <span>{displaySymbol(mobileActionTarget.symbol)}</span>
                {mobileActionTarget.quote?.price != null && (
                  <span className="text-[13px] font-normal tabular-nums text-muted-foreground">
                    {fmtPrice(mobileActionTarget.quote.price)}
                  </span>
                )}
              </div>
            </div>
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
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                        className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                        className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-destructive hover:bg-destructive/10 active:bg-destructive/20 text-left transition-colors font-medium"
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
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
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
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-[13px] text-foreground hover:bg-muted active:bg-muted/80 text-left transition-colors"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                      <span className="truncate">{l.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
