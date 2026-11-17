import React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Watchlist } from "@/components/watchlist/Watchlist";
import { SymbolDetails } from "@/components/watchlist/SymbolDetails";
import { SymbolNews } from "@/components/watchlist/SymbolNews";
import { useTranslation } from "@/i18n/LanguageContext";

export const MobileWatchlistSheet = ({
  open,
  onOpenChange,
  sections,
  quotes,
  activeSymbol,
  onSelectSymbol,
  onRemoveSymbol,
  onAddSymbol,
  lists,
  onMoveSymbol,
  onMoveToList,
  onAddToList,
  onAddSection,
  onDeleteSection,
  onRenameSection,
  showExtHours,
  onToggleExtHours,
}) => {
  const { t } = useTranslation();

  const handleSelect = (s) => {
    onSelectSymbol(s);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[85vh] p-0 flex flex-col bg-card border-t border-border rounded-t-xl overflow-hidden">
        <SheetHeader className="px-4 py-3 border-b border-border shrink-0 text-left">
          <SheetTitle className="text-base font-semibold">{t("chart.mobileWatchlistTitle")}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto">
            <Watchlist
              sections={sections}
              quotes={quotes}
              active={activeSymbol}
              isMobile={true}
              onSelect={handleSelect}
              onRemove={onRemoveSymbol}
              onAdd={onAddSymbol}
              lists={lists}
              onMoveSymbol={onMoveSymbol}
              onMoveToList={onMoveToList}
              onAddToList={onAddToList}
              onAddSection={onAddSection}
              onDeleteSection={onDeleteSection}
              onRenameSection={onRenameSection}
              allLists={lists?.lists || []}
              showExtHours={showExtHours}
              onToggleExtHours={onToggleExtHours}
            />
          </div>
          <div className="border-t border-border bg-[#131722] p-3 shrink-0 max-h-[220px] overflow-y-auto tv-scroll">
            <SymbolDetails symbol={activeSymbol} quote={quotes[activeSymbol]} showExtHours={showExtHours} />
            <SymbolNews symbol={activeSymbol} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileWatchlistSheet;
