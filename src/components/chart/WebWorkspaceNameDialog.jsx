import { useId, useLayoutEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WorkspacePresetPicker } from "./WorkspacePresetPicker";
import { useTranslation } from "@/i18n/LanguageContext";

export function WebWorkspaceNameDialog({ open, onOpenChange, mode, currentName, onSubmit, restoreFocus }) {
  const { t } = useTranslation();
  const id = useId();
  const busyRef = useRef(false);
  const inputRef = useRef(null);
  const [name, setName] = useState("");
  const [presetId, setPresetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = mode === "copy";
  const initialName = copy && currentName ? t("workspaces.copyName", { name: currentName }) : "";

  useLayoutEffect(() => {
    if (!open) return;
    setName(initialName);
    setPresetId("");
    setFailed(false);
  }, [open, initialName]);

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFailed(false);
    let ok = false;
    try {
      ok = await (presetId && !copy ? onSubmit(trimmed, presetId) : onSubmit(trimmed));
    } catch {
      ok = false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    if (ok) onOpenChange(false);
    else {
      setFailed(true);
      inputRef.current?.focus();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!busyRef.current) onOpenChange(next);
    }}>
      <DialogContent
        className="w-[calc(100%-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto sm:max-w-md bg-card text-foreground motion-reduce:!animate-none"
        overlayClassName="motion-reduce:!animate-none"
        closeLabel={t("frontendAudit.close")}
        showCloseButton={!busy}
        data-testid={copy ? "save-as-workspace-dialog" : "new-workspace-dialog"}
        onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}
      >
        <DialogHeader>
          <DialogTitle>{t(copy ? "workspaces.copyAction" : "workspaces.newWorkspace")}</DialogTitle>
          <DialogDescription className="text-foreground/80">{t(copy ? "workspaces.copyDescription" : "workspacePresets.createDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {!copy && <WorkspacePresetPicker value={presetId} disabled={busy} onChange={(id) => { setPresetId(id); setName(id ? t(`workspacePresets.${id}`) : ""); }} />}
          <div>
            <label htmlFor={id} className="mb-1.5 block font-medium text-foreground">{t("workspaces.nameLabel")}</label>
            <input id={id} ref={inputRef} value={name} onChange={(event) => setName(event.target.value)} readOnly={busy}
              className="h-10 w-full rounded border border-border bg-background px-3 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              data-testid={copy ? "save-as-name-input" : "workspace-name-input"} />
          </div>
          {busy && <p role="status" className="text-sm text-foreground">{t("workspaces.savePending")}</p>}
          {failed && <p role="alert" className="rounded border border-border bg-muted p-2 text-sm text-foreground">{t(copy ? "chart.workspaceSaveError" : "chart.workspaceCreateError")}</p>}
          <DialogFooter className="gap-2">
            <button type="button" disabled={busy} onClick={() => onOpenChange(false)} className="min-h-10 rounded border border-border px-3 hover:bg-accent disabled:opacity-50 focus-visible:outline focus-visible:outline-ring">{t("workspaces.cancel")}</button>
            <button type="submit" disabled={busy || !name.trim()} className="min-h-10 rounded bg-[#2456df] px-3 font-semibold text-white hover:bg-[#1e4bd8] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              data-testid={copy ? "save-as-submit-btn" : "create-workspace-submit-btn"}>
              {t(copy ? "workspaces.createCopy" : "workspaces.create")}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
