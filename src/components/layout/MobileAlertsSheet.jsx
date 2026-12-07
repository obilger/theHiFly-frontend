import React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertsPanel } from "@/components/alerts/AlertsPanel";
import { useTranslation } from "@/i18n/LanguageContext";

export const MobileAlertsContent = ({
  alerts,
  quotes,
  onSelectAlert,
  onRemoveAlert,
  onResetAlert,
  onAddAlert,
  onEditAlert,
  fontSize = "14",
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-background" data-testid="mobile-alerts-page" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 14 }}>
      <div className="px-4 py-3 border-b border-border bg-card/55 backdrop-blur-xl shrink-0 text-left">
        <h2 className="text-base font-semibold text-foreground">{t("chart.mobileAlertsTitle")}</h2>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        <AlertsPanel
          fontSize={fontSize}
          mobileBottomNavClearance
          alerts={alerts}
          quotes={quotes}
          onSelect={onSelectAlert}
          onRemove={onRemoveAlert}
          onReset={onResetAlert}
          onAdd={onAddAlert}
          onEdit={onEditAlert}
        />
      </div>
    </div>
  );
};

export const MobileAlertsSheet = ({
  open,
  onOpenChange,
  alerts,
  quotes,
  onSelectAlert,
  onRemoveAlert,
  onResetAlert,
  onAddAlert,
  onEditAlert,
}) => {
  const { t } = useTranslation();

  const handleSelect = (al) => {
    if (onSelectAlert) onSelectAlert(al);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[80vh] p-0 flex flex-col bg-card border-t border-border rounded-t-xl">
        <SheetHeader className="px-4 py-3 border-b border-border shrink-0 text-left">
          <SheetTitle className="text-base font-semibold">{t("chart.mobileAlertsTitle")}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 min-h-0 overflow-y-auto">
          <AlertsPanel
            alerts={alerts}
            quotes={quotes}
            onSelect={handleSelect}
            onRemove={onRemoveAlert}
            onReset={onResetAlert}
            onAdd={onAddAlert}
            onEdit={onEditAlert}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileAlertsSheet;
