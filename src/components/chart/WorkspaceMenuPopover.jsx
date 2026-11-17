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
    const list = [];
    if (ws.indicators) {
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
      className="fixed z-50 w-80 max-h-[85vh] flex flex-col bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl text-[#d1d4dc] overflow-hidden"
      style={{
        top: anchorEl ? `${anchorEl.getBoundingClientRect().bottom + 6}px` : "50px",
        left: anchorEl ? `${Math.max(10, Math.min(window.innerWidth - 330, anchorEl.getBoundingClientRect().right - 320))}px` : "auto",
        right: anchorEl ? "auto" : "20px",
      }}
      data-testid="workspace-menu-popover"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#2a2e39] bg-[#171a22]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#2962ff]" />
          <span className="text-xs font-semibold text-white tracking-wide uppercase">
            {t("workspaces.title")}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSaveAsWorkspace?.();
            }}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#363a45]/60 hover:bg-[#363a45] text-[#d1d4dc] hover:text-white transition-colors text-[11px] font-medium"
            title={t("workspaces.saveAs")}
            data-testid="save-as-workspace-btn"
          >
            <Copy className="w-3 h-3 text-[#2962ff]" />
            <span>{t("workspaces.saveAs")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNewWorkspace();
            }}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#2962ff]/20 hover:bg-[#2962ff] text-[#2962ff] hover:text-white transition-colors text-[11px] font-medium"
            title={t("workspaces.newWorkspace")}
            data-testid="new-workspace-btn"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t("workspaces.newWorkspace")}</span>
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
                  ? "bg-[#2962ff]/10 border-[#2962ff] shadow-sm"
                  : "bg-[#242731]/60 hover:bg-[#242731] border-[#2f3241] hover:border-[#3d4154]"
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
                      className="flex-1 bg-[#131722] border border-[#2962ff] text-white text-xs px-2 py-0.5 rounded outline-none"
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
                      className="p-1 text-[#787b86] hover:text-white"
                      title={t("workspaces.cancel")}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className={`text-xs font-semibold truncate ${isActive ? "text-[#2962ff]" : "text-white"}`}>
                        {ws.name || "Default"}
                      </span>
                      {isActive && (
                        <span className="px-1.5 py-0.2 text-[9px] font-bold rounded bg-[#2962ff] text-white uppercase tracking-wider shrink-0">
                          {t("workspaces.activeBadge")}
                        </span>
                      )}
                    </div>
                    {/* Action Icons: Rename & Delete */}
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => handleStartRename(ws, e)}
                        className="p-1 rounded text-[#787b86] hover:text-white hover:bg-[#363a45] transition-colors"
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
                            ? "text-[#4f5361] cursor-not-allowed opacity-40"
                            : "text-[#787b86] hover:text-red-400 hover:bg-[#363a45]"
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
              <div className="mt-2 text-[11px] text-[#787b86] space-y-1">
                <div className="flex items-center justify-between">
                  <span>{t("workspaces.timeframe")}:</span>
                  <span className="text-[#d1d4dc] font-medium">{ws.interval || "1h"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0">{t("workspaces.indicators")}:</span>
                  <span className="text-[#d1d4dc] font-medium truncate text-right max-w-[170px]" title={getIndicatorsSummary(ws)}>
                    {getIndicatorsSummary(ws)}
                  </span>
                </div>
                {ws.updated_at && (
                  <div className="flex items-center justify-between pt-1 border-t border-[#2a2e39]/50 text-[10px]">
                    <span className="flex items-center gap-1 text-[#606474]">
                      <Clock className="w-3 h-3" />
                      {t("workspaces.updated")}
                    </span>
                    <span className="text-[#888c9d]">{formatDate(ws.updated_at)}</span>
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
