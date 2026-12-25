import { WorkspacePresetPicker } from "./WorkspacePresetPicker";
import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/i18n/LanguageContext";

export function NewWorkspaceDialog({ open, onOpenChange, onCreate }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [presetId, setPresetId] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingRef = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (open) { setName(""); setPresetId(""); setFailed(false); }
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || pendingRef.current) return;
    pendingRef.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const ok = await (presetId ? onCreate(trimmed, presetId) : onCreate(trimmed));
      if (ok) onOpenChange(false);
      else setFailed(true);
    } catch { setFailed(true); }
    finally { pendingRef.current = false; setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pendingRef.current) onOpenChange(next); }}>
      <DialogContent className="max-h-[calc(100dvh-24px)] overflow-y-auto sm:max-w-md bg-card border-border text-foreground" data-testid="new-workspace-dialog">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {t("workspaces.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <WorkspacePresetPicker value={presetId} disabled={busy} onChange={(id) => { setPresetId(id); setName(id ? t(`workspacePresets.${id}`) : ""); }} />
          <div>
            <Input
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("workspaces.namePlaceholder")}
              className="bg-background border-border text-foreground text-sm"
              autoFocus
              data-testid="workspace-name-input"
            />
          </div>
          {failed && <p role="alert">{t("chart.workspaceCreateError")}</p>}
          <DialogFooter className="gap-2 sm:gap-0 justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => onOpenChange(false)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {t("workspaces.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={busy || !name.trim()}
              className="bg-[#2962ff] hover:bg-[#1e4bd8] text-white text-xs font-semibold px-4"
              data-testid="create-workspace-submit-btn"
            >
              {t("workspaces.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
