import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/i18n/LanguageContext";

export function SaveAsWorkspaceDialog({ open, onOpenChange, currentName, onSaveAs }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");

  useEffect(() => {
    if (open) {
      setName(currentName ? `${currentName} (Copy)` : "");
    }
  }, [open, currentName]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSaveAs(trimmed);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border text-foreground" data-testid="save-as-workspace-dialog">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {t("workspaces.saveAsTitle")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("workspaces.namePlaceholder")}
              className="bg-background border-border text-foreground text-sm"
              autoFocus
              data-testid="save-as-name-input"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0 justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {t("workspaces.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!name.trim()}
              className="bg-[#2962ff] hover:bg-[#1e4bd8] text-white text-xs font-semibold px-4"
              data-testid="save-as-submit-btn"
            >
              {t("workspaces.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
