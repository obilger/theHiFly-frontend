import { nativeWorkspaceIndicatorNames } from "@/lib/workspacePresets";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
const control = `inline-flex min-h-9 items-center justify-center gap-1.5 rounded px-2 font-medium hover:bg-accent aria-disabled:cursor-wait disabled:opacity-45 ${focus}`;
const indicators = [["ribbon", "Ribbon"], ["volume", "Volume"], ["volumeProfile", "Volume Profile"], ["rsi", "RSI"], ["macd", "MACD"], ["stochasticRsi", "Stoch RSI"]];

function details(workspace, t, lang) {
  const values = nativeWorkspaceIndicatorNames(workspace) ?? indicators.filter(([id]) => workspace.indicators?.[id]).map(([, name]) => name);
  if (Array.isArray(workspace.pinescripts)) values.push(...workspace.pinescripts.map((script) => script.title).filter(Boolean));
  const summary = values.length > 3
    ? `${values.slice(0, 3).join(", ")} +${values.length - 3}`
    : values.join(", ") || t("workspaces.none");
  const parsed = workspace.updated_at ? new Date(workspace.updated_at) : null;
  const date = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleDateString(lang) : "";
  return { summary, date, all: values.join(", ") };
}

function position(anchor) {
  const margin = 12;
  const width = Math.min(380, window.innerWidth - 2 * margin);
  const rect = anchor?.getBoundingClientRect();
  const belowTop = Math.max(margin, (rect?.bottom ?? 44) + 6);
  const below = window.innerHeight - belowTop - margin;
  const above = (rect?.top ?? 0) - 6 - margin;
  const left = Math.max(margin, Math.min(window.innerWidth - margin - width, rect ? rect.right - width : window.innerWidth - margin - width));
  return below < Math.min(300, above)
    ? { left, width, bottom: window.innerHeight - rect.top + 6, maxHeight: above }
    : { left, width, top: belowTop, maxHeight: Math.max(0, below) };
}

export function WebWorkspaceMenu({
  open, anchorEl, onClose, restoreFocus, workspaces, activeWorkspaceId,
  onSelectWorkspace, onNewWorkspace, onSaveAsWorkspace, onRenameWorkspace, onDeleteWorkspace, readOnly = false,
}) {
  const { t, lang } = useTranslation();
  const labelId = useId();
  const renameId = useId();
  const panel = useRef(null);
  const pendingRef = useRef(false);
  const openVersion = useRef(0);
  const renameControl = useRef(null);
  const [placement, setPlacement] = useState(null);
  const [editing, setEditing] = useState(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(false);

  useLayoutEffect(() => {
    if (!open) {
      openVersion.current += 1;
      setEditing(null);
      setFailure(false);
      return undefined;
    }
    const update = () => setPlacement(position(anchorEl));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchorEl]);

  useLayoutEffect(() => {
    if (!open) return;
    const target = panel.current?.querySelector('[aria-current="true"]') || panel.current;
    target?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (!panel.current?.contains(event.target) && !anchorEl?.contains(event.target)) onClose();
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open, anchorEl, onClose]);

  if (!open) return null;

  const dismiss = () => {
    onClose();
    restoreFocus();
  };
  const cancelRename = () => {
    setEditing(null);
    requestAnimationFrame(() => renameControl.current?.focus());
  };
  const activate = async (workspace) => {
    if (pendingRef.current || workspace.id === activeWorkspaceId) return;
    const version = openVersion.current;
    pendingRef.current = true;
    setPending(true);
    setFailure(false);
    try {
      const confirmed = await onSelectWorkspace(workspace);
      if (version !== openVersion.current) return;
      if (confirmed) dismiss();
      else setFailure(true);
    } catch {
      if (version === openVersion.current) setFailure(true);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <div
      ref={panel}
      role="dialog"
      aria-labelledby={labelId}
      tabIndex={-1}
      data-testid="workspace-menu-popover"
      style={placement ?? { width: "min(380px, calc(100vw - 24px))", top: 50, right: 12, maxHeight: "calc(100dvh - 62px)" }}
      className="fixed z-50 flex flex-col overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-lg outline-none"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && !anchorEl?.contains(event.relatedTarget)) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.preventDefault();
        if (editing) cancelRename();
        else dismiss();
      }}
    >
      <div className="border-b border-border p-3">
        <h2 id={labelId} className="mb-2 text-base font-semibold">{t("workspaces.title")}</h2>
        {readOnly ? <p className="text-sm text-muted-foreground">{t("workspacePresets.guestNote")}</p> : <div className="flex flex-wrap gap-2">
          <button type="button" className={`${control} border border-border text-foreground`} disabled={pending} onClick={() => { onClose(); onSaveAsWorkspace(); }} data-testid="save-as-workspace-btn">
            <Copy size={14} aria-hidden="true" />{t("workspaces.copyAction")}
          </button>
          <button type="button" className={`${control} text-foreground`} disabled={pending} onClick={() => { onClose(); onNewWorkspace(); }} data-testid="new-workspace-btn">
            <Plus size={14} aria-hidden="true" />{t("workspaces.newWorkspace")}
          </button>
        </div>}
      </div>
      {pending && <p role="status" className="px-3 py-2 text-sm text-foreground">{t("workspaces.switchPending")}</p>}
      {failure && <p role="alert" className="border-b border-border px-3 py-2 text-sm text-foreground">{t("workspaces.switchError")}</p>}
      <ul className="divide-y divide-border">
        {workspaces.map((ws) => {
          const selected = ws.id === activeWorkspaceId;
          const name = ws.name || t("workspaces.defaultName");
          const { summary, date, all } = details(ws, t, lang);
          return (
            <li key={ws.id} className={`min-w-0 px-3 py-2 ${selected ? "bg-accent/50" : ""}`} data-testid={`workspace-card-${ws.id}`}>
              {!readOnly && editing?.id === ws.id ? (
                <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const name = editing.name.trim();
                  if (!name) return;
                  // Renaming retains the existing callback and backend behavior.
                  onRenameWorkspace(ws.id, name);
                  cancelRename();
                }}>
                  <div className="min-w-[7rem] flex-1">
                    <label className="block font-medium" htmlFor={renameId}>{t("workspaces.nameLabel")}</label>
                    <input id={renameId} autoFocus value={editing.name} onChange={(event) => setEditing({ id: ws.id, name: event.target.value })} className={`h-9 w-full rounded border border-border bg-background px-2 ${focus}`} data-testid={`workspace-rename-input-${ws.id}`} />
                  </div>
                  <button type="submit" className={control} disabled={!editing.name.trim()} aria-label={t("workspaces.save")} data-testid={`workspace-rename-save-${ws.id}`}><Check size={16} aria-hidden="true" /></button>
                  <button type="button" className={control} onClick={cancelRename} aria-label={t("workspaces.cancel")}><X size={16} aria-hidden="true" /></button>
                </form>
              ) : (
                <div className="flex items-start gap-1">
                  <button
                    type="button" aria-current={selected ? "true" : undefined} aria-disabled={pending || undefined}
                    aria-label={selected ? t("workspaces.currentNamed", { name }) : name} title={name}
                    onClick={() => activate(ws)} data-testid={`workspace-select-${ws.id}`}
                    className={`flex min-h-9 min-w-0 flex-1 flex-wrap items-start gap-x-2 gap-y-1 max-[359px]:flex-col rounded px-1.5 py-1.5 text-left text-foreground hover:bg-accent ${focus}`}
                  >
                    <span className="min-w-0 max-w-full flex-1 break-words font-semibold [overflow-wrap:anywhere]">{name}</span>
                    {selected && <span className="flex shrink-0 items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-xs text-foreground"><Check size={12} aria-hidden="true" />{t("workspaces.activeBadge")}</span>}
                  </button>
                  {!readOnly && <><button type="button" disabled={pending} className={`${control} text-foreground`} aria-label={t("workspaces.renameNamed", { name })} title={t("workspaces.rename")} data-testid={`rename-workspace-btn-${ws.id}`}
                    ref={(el) => { if (el && renameControl.current?.dataset.testid === el.dataset.testid) renameControl.current = el; }}
                    onClick={(event) => { renameControl.current = event.currentTarget; setEditing({ id: ws.id, name }); }}>
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button type="button" disabled={pending || workspaces.length <= 1} className={`${control} text-foreground hover:text-destructive`} aria-label={t("workspaces.deleteNamed", { name })} title={workspaces.length <= 1 ? t("workspaces.cannotDeleteLast") : t("workspaces.delete")} data-testid={`delete-workspace-btn-${ws.id}`}
                    onClick={() => { onClose(); onDeleteWorkspace(ws); }}>
                    <Trash2 size={15} aria-hidden="true" />
                  </button></>}
                </div>
              )}
              <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 px-1.5 text-xs leading-relaxed text-foreground/85">
                <span>{t("workspaces.timeframe")}: {ws.interval || "1h"}</span>
                <span className="min-w-0 max-w-full truncate" title={all}>{t("workspaces.indicators")}: {summary}</span>
                {date && <span>{t("workspaces.updated")}: {date}</span>}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
