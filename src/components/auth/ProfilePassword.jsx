import { ProfileAction } from "./ProfileAction";
import { useState } from "react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/i18n/LanguageContext";
import { isNativeMobileApp } from "@/lib/nativeBridge";

function PasswordAction({ menu, ...props }) {
  const button = <button type="button" {...props} />;
  return menu ? (
    <DropdownMenuItem asChild disabled={props.disabled} onSelect={(event) => event.preventDefault()}>
      {button}
    </DropdownMenuItem>
  ) : button;
}

export function ProfilePassword({ menu = false }) {
  const { user, forgotPassword } = useAuth();
  const { t } = useTranslation();
  const [step, setStep] = useState("idle");
  if (isNativeMobileApp() || user?.provider !== "email" || !user.email?.trim()) return null;

  const busy = step === "sending";
  const send = async () => {
    if (busy) return;
    setStep("sending");
    try {
      await forgotPassword(user.email.trim());
      setStep("requested");
    } catch {
      setStep("error");
    }
  };

  if (step === "requested") {
    return <p role="status" data-testid="change-password-status" className="mt-2 text-[13px] text-foreground">{t("auth.changePasswordRequested")}</p>;
  }

  return (
    <div className="mt-1 text-[13px]">
      <ProfileAction menu={menu} icon={KeyRound} data-testid="change-password" aria-expanded={step !== "idle"}
        disabled={busy} onClick={() => setStep(step === "idle" ? "confirm" : "idle")}>
        {t("auth.changePassword")}
      </ProfileAction>
      {step !== "idle" && (
        <div className="space-y-2 pb-2" aria-busy={busy}>
          <p className="text-muted-foreground">{t("auth.changePasswordHelp")}</p>
          {step === "error" && <p role="alert" data-testid="change-password-error" className="text-destructive">{t("auth.genericError")}</p>}
          <div className="flex flex-wrap gap-2">
            <PasswordAction menu={menu} disabled={busy} onClick={send} data-testid="change-password-send"
              className="min-h-9 rounded bg-primary px-3 text-primary-foreground disabled:opacity-50">{t("auth.sendResetLink")}</PasswordAction>
            <PasswordAction menu={menu} disabled={busy} onClick={() => setStep("idle")} data-testid="change-password-cancel"
              className="min-h-9 rounded px-2 text-foreground hover:bg-accent">{t("watchlist.cancel")}</PasswordAction>
          </div>
        </div>
      )}
    </div>
  );
}
