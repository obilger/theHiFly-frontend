import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTranslation } from "@/i18n/LanguageContext";

export function DeleteWorkspaceDialog({ open, onOpenChange, workspace, isActive, onConfirm, restoreFocus }) {
  const { t } = useTranslation();

  if (!workspace) return null;

  const desc = t("workspaces.deleteConfirmDesc", { name: workspace.name || (restoreFocus ? t("workspaces.defaultName") : "Workspace") });
  const activeWarning = isActive ? ` ${t("workspaces.deleteActiveWarning")}` : "";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        className={`sm:max-w-md bg-card border-border text-foreground ${restoreFocus ? "w-[calc(100%-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto break-words motion-reduce:!animate-none" : ""}`}
        onCloseAutoFocus={restoreFocus ? (event) => { event.preventDefault(); restoreFocus(); } : undefined}
        data-testid="delete-workspace-dialog"
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base font-semibold text-destructive">
            {t("workspaces.deleteConfirmTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-muted-foreground pt-1 leading-relaxed">
            {desc}
            {activeWarning && (
              <span className="block mt-2 font-medium text-amber-500">
                {activeWarning}
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-0 mt-3">
          <AlertDialogCancel
            onClick={() => onOpenChange(false)}
            className="text-xs border-border bg-transparent text-muted-foreground hover:bg-muted"
          >
            {t("workspaces.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onConfirm(workspace.id);
              onOpenChange(false);
            }}
            className="bg-destructive hover:bg-destructive/90 text-white text-xs font-semibold"
            data-testid="confirm-delete-workspace-btn"
          >
            {t("workspaces.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

