import { nativeWorkspaceIndicatorNames } from "@/lib/workspacePresets";
import { useState, useRef, useEffect } from "react";
import { Plus, Copy, Trash2, Pencil, Check, X, Layers, Clock } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";

export function WorkspaceMenuPopover({
  open,
  onClose,
  workspaces = [],
  activeWorkspaceId,
  onSelectWorkspace,
  onNewWorkspace,
  onSaveAsWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  user,
  anchorEl,
}) {
  const { t } = useTranslation();
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const popoverRef = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    if (!open) {
      setEditingId(null);
      return;
    }

    const handleClickOutside = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        (!anchorEl || !anchorEl.contains(e.target))
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, anchorEl]);

  if (!open) return null;

  const handleStartRename = (ws, e) => {
    e.stopPropagation();
    setEditingId(ws.id);
    setEditName(ws.name || "");
  };

  const handleSaveRename = (wsId, e) => {
    e.stopPropagation();
    const trimmed = editName.trim();
    if (trimmed && trimmed !== "") {
      onRenameWorkspace(wsId, trimmed);
    }
    setEditingId(null);
  };

  const handleCancelRename = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const getIndicatorsSummary = (ws) => {
    const nativeNames = nativeWorkspaceIndicatorNames(ws);
    const list = nativeNames ?? [];
    if (!nativeNames && ws.indicators) {
      if (ws.indicators.ribbon) list.push("Ribbon");
      if (ws.indicators.volume) list.push("Volume");
      if (ws.indicators.volumeProfile) list.push("Volume Profile");
      if (ws.indicators.rsi) list.push("RSI");
      if (ws.indicators.macd) list.push("MACD");
      if (ws.indicators.stochasticRsi) list.push("Stoch RSI");
    }
    if (Array.isArray(ws.pinescripts)) {
      ws.pinescripts.forEach((p) => {
        if (p.title) list.push(p.title);
      });
    }
    if (list.length === 0) return t("workspaces.none");
    if (list.length <= 3) return list.join(", ");
    return `${list.slice(0, 3).join(", ")} +${list.length - 3}`;
  };

  const formatDate = (isoString) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch (_) {
      return "";
    }
  };

  return (
    <div
      ref={popoverRef}
      className="fixed z-50 w-80 max-h-[85vh] flex flex-col bg-popover border border-border rounded-md shadow-md text-popover-foreground text-[13px] font-normal overflow-hidden"
      style={{
        // Match the watchlist context menu: fixed 13px text, independent of
        // chart/watchlist font scaling inherited from surrounding panels.
        "--font-scale": 1,
        fontFamily: "inherit",
        top: anchorEl ? `${anchorEl.getBoundingClientRect().bottom + 6}px` : "50px",
        left: anchorEl ? `${Math.max(10, Math.min(window.innerWidth - 330, anchorEl.getBoundingClientRect().right - 320))}px` : "auto",
        right: anchorEl ? "auto" : "20px",
      }}
      data-testid="workspace-menu-popover"
    >
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-border bg-popover">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-primary" />
          <h2 className="text-[16px] font-normal text-popover-foreground">
            {t("workspaces.title")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSaveAsWorkspace?.();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-accent text-card-foreground hover:text-foreground transition-colors text-[13px] font-normal whitespace-nowrap"
            title={t("workspaces.saveAs")}
            data-testid="save-as-workspace-btn"
          >
            <Copy className="w-3.5 h-3.5 text-primary" />
            <span>Save As</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNewWorkspace();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-accent text-primary hover:text-foreground transition-colors text-[13px] font-normal whitespace-nowrap"
            title={t("workspaces.newWorkspace")}
            data-testid="new-workspace-btn"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Workspaces Cards List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 max-h-[380px] tv-scroll">
        {workspaces.map((ws) => {
          const isActive = ws.id === activeWorkspaceId;
          const isEditing = editingId === ws.id;

          return (
            <div
              key={ws.id}
              onClick={() => {
                if (!isEditing && !isActive) {
                  onSelectWorkspace(ws);
                  onClose();
                }
              }}
              className={`group relative flex flex-col p-2.5 rounded-md border transition-all cursor-pointer ${
                isActive
                  ? "bg-primary/10 border-primary shadow-sm"
                  : "bg-muted/60 hover:bg-muted border-border hover:border-ring"
              }`}
              data-testid={`workspace-card-${ws.id}`}
            >
              {/* Card Top: Title & Actions */}
              <div className="flex items-center justify-between gap-2 min-h-[24px]">
                {isEditing ? (
                  <div className="flex items-center gap-1.5 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveRename(ws.id, e);
                        if (e.key === "Escape") handleCancelRename(e);
                      }}
                      autoFocus
                      className="flex-1 bg-background border border-primary text-foreground text-xs px-2 py-0.5 rounded outline-none"
                      data-testid={`workspace-rename-input-${ws.id}`}
                    />
                    <button
                      type="button"
                      onClick={(e) => handleSaveRename(ws.id, e)}
                      className="p-1 text-emerald-400 hover:text-emerald-300"
                      title={t("workspaces.save")}
                      data-testid={`workspace-rename-save-${ws.id}`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelRename}
                      className="p-1 text-muted-foreground hover:text-foreground"
                      title={t("workspaces.cancel")}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className={`text-[16px] font-normal truncate ${isActive ? "text-primary" : "text-popover-foreground"}`}>
                        {ws.name || "Default"}
                      </span>
                      {isActive && (
                        <span className="px-1.5 py-0.5 text-[13px] font-normal rounded bg-[#2962ff] text-white shrink-0">
                          {t("workspaces.activeBadge")}
                        </span>
                      )}
                    </div>
                    {/* Action Icons: Rename & Delete */}
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => handleStartRename(ws, e)}
                        className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title={t("workspaces.rename")}
                        data-testid={`rename-workspace-btn-${ws.id}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteWorkspace(ws);
                        }}
                        disabled={workspaces.length <= 1}
                        className={`p-1 rounded transition-colors ${
                          workspaces.length <= 1
                            ? "text-muted-foreground cursor-not-allowed opacity-40"
                            : "text-muted-foreground hover:text-destructive hover:bg-accent"
                        }`}
                        title={
                          workspaces.length <= 1
                            ? t("workspaces.cannotDeleteLast")
                            : t("workspaces.delete")
                        }
                        data-testid={`delete-workspace-btn-${ws.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Card Details Summary */}
              <div className="mt-2 text-[13px] text-muted-foreground space-y-1">
                <div className="flex items-center justify-between">
                  <span>{t("workspaces.timeframe")}:</span>
                  <span className="text-card-foreground font-normal">{ws.interval || "1h"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0">{t("workspaces.indicators")}:</span>
                  <span className="text-card-foreground font-normal truncate text-right max-w-[170px]" title={getIndicatorsSummary(ws)}>
                    {getIndicatorsSummary(ws)}
                  </span>
                </div>
                {ws.updated_at && (
                  <div className="flex items-center justify-between pt-1 border-t border-border/50 text-[13px]">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {t("workspaces.updated")}
                    </span>
                    <span className="text-muted-foreground">{formatDate(ws.updated_at)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
