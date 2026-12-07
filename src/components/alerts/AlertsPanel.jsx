import { ArrowDownRight, ArrowUpRight, BellRing, Edit2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { displaySymbol, fmtPrice } from "@/lib/format";
import { C } from "@/lib/chartTheme";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { useTranslation } from "@/i18n/LanguageContext";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

const AlertRow = ({ alert, quote, onSelect, onRemove, onReset, onEdit }) => {
  const { t } = useTranslation();
  const triggered = alert.status === "triggered";
  const Icon = alert.condition === "above" || alert.condition === "greater" ? ArrowUpRight : ArrowDownRight;
  const color = alert.condition === "above" || alert.condition === "greater" ? C.up : C.down;
  const targetLabel = alert.target && alert.target !== "Price" ? `${alert.target} ` : "";
  const condText =
    alert.condition === "above"
      ? t("alerts.crossingUp").toLowerCase()
      : alert.condition === "below"
      ? t("alerts.crossingDown").toLowerCase()
      : alert.condition === "greater"
      ? t("alerts.greaterThan").toLowerCase()
      : alert.condition === "less"
      ? t("alerts.lessThan").toLowerCase()
      : t("alerts.crossing").toLowerCase();
  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div
          role="button"
          tabIndex={0}
          data-testid={`alert-row-${alert.id}`}
          onClick={() => onSelect(alert)}
          onKeyDown={(e) => e.key === "Enter" && onSelect(alert)}
          className={`group px-3 py-2 border-b border-border cursor-pointer hover:bg-muted/40 ${triggered ? "bg-[#ff9800]/5" : ""}`}
        >
          <div className="flex items-center gap-2">
            <Icon size={14} style={{ color }} />
            <span className="font-semibold text-[13px] text-foreground">{displaySymbol(alert.symbol)}</span>
            <span className="text-[12px] font-medium text-[#2962ff]">{targetLabel}</span>
            <span className="text-[12px] text-muted-foreground">{condText}</span>
            <span className="text-[12px] text-foreground tabular-nums font-medium">{fmtPrice(alert.price)}</span>
            <span className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100">
              <button type="button" title={t("alerts.editAlert")} data-testid={`alert-edit-${alert.id}`} onClick={(e) => { e.stopPropagation(); onEdit(alert); }} className="w-6 h-6 rounded grid place-items-center text-muted-foreground hover:text-[#2962ff]">
                <Edit2 size={13} />
              </button>
              {triggered && (
                <button type="button" title={t("alerts.reactivate")} data-testid={`alert-reset-${alert.id}`} onClick={(e) => { e.stopPropagation(); onReset(alert.id); }} className="w-6 h-6 rounded grid place-items-center text-muted-foreground hover:text-[#2962ff]">
                  <RotateCcw size={13} />
                </button>
              )}
              <button type="button" title={t("alerts.delete")} data-testid={`alert-delete-${alert.id}`} onClick={(e) => { e.stopPropagation(); onRemove(alert.id); }} className="w-6 h-6 rounded grid place-items-center text-muted-foreground hover:text-[#f23645]">
                <Trash2 size={13} />
              </button>
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            {triggered ? (
              <span className="flex items-center gap-1 text-[#ff9800]" data-testid={`alert-status-${alert.id}`}>
                <BellRing size={11} /> {t("alerts.triggeredAt", { date: fmtDate(alert.triggered_at), price: fmtPrice(alert.triggered_price) })}
              </span>
            ) : (
              <span data-testid={`alert-status-${alert.id}`}>
                {t("alerts.activeCurrent", { price: quote ? fmtPrice(quote.price) : "—" })}
              </span>
            )}
            {alert.note && <span className="truncate">· {alert.note}</span>}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-40 bg-card border-border text-foreground">
        <ContextMenuItem
          data-testid={`context-menu-edit-alert-${alert.id}`}
          onClick={() => onEdit(alert)}
          className="flex items-center gap-2 cursor-pointer focus:bg-muted focus:text-[#2962ff]"
        >
          <Edit2 size={14} />
          <span>{t("alerts.editAlert")}</span>
        </ContextMenuItem>
        <ContextMenuItem
          data-testid={`context-menu-delete-alert-${alert.id}`}
          onClick={() => onRemove(alert.id)}
          className="flex items-center gap-2 cursor-pointer focus:bg-muted focus:text-[#f23645]"
        >
          <Trash2 size={14} />
          <span>{t("alerts.deleteAlert")}</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};

export const AlertsPanel = ({ alerts, quotes, onSelect, onRemove, onReset, onAdd, onEdit, fontSize = "14", mobileBottomNavClearance = false }) => {
  const { t } = useTranslation();
  const active = alerts.filter((a) => a.status === "active");
  const triggered = alerts.filter((a) => a.status === "triggered");
  return (
    <div className="flex flex-col min-h-0 flex-1 bg-background text-foreground" data-testid="alerts-panel" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
      <div className="h-[38px] shrink-0 flex items-center px-2 gap-1 border-b border-border">
        <span className="text-[13px] font-semibold text-foreground flex-1">{t("alerts.title")}</span>
        <button type="button" data-testid="alerts-add-button" title={t("alerts.newAlert")} onClick={onAdd} className="w-7 h-7 rounded grid place-items-center text-foreground hover:bg-muted">
          <Plus size={16} />
        </button>
      </div>
      <div className={`flex-1 overflow-y-auto tv-scroll ${mobileBottomNavClearance ? "pb-[calc(132px+env(safe-area-inset-bottom,0px))]" : ""}`}>
        {!alerts.length && (
          <div className="p-6 text-center text-[12px] text-muted-foreground" data-testid="alerts-empty">
            {t("alerts.noAlerts")}
          </div>
        )}
        {triggered.length > 0 && (
          <div className="px-3 h-7 flex items-center text-[11px] font-semibold uppercase tracking-wider text-[#ff9800]">
            {t("alerts.triggeredCount", { count: triggered.length })}
          </div>
        )}
        {triggered.map((a) => <AlertRow key={a.id} alert={a} quote={quotes[a.symbol]} onSelect={onSelect} onRemove={onRemove} onReset={onReset} onEdit={onEdit} />)}
        {active.length > 0 && (
          <div className="px-3 h-7 flex items-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t("alerts.activeCount", { count: active.length })}
          </div>
        )}
        {active.map((a) => <AlertRow key={a.id} alert={a} quote={quotes[a.symbol]} onSelect={onSelect} onRemove={onRemove} onReset={onReset} onEdit={onEdit} />)}
      </div>
    </div>
  );
};
