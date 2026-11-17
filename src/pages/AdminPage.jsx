import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowLeft, Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { formatApiError, useAuth } from "@/hooks/useAuth";
import { ADMIN_PATH } from "@/lib/adminPath";

const API = `${process.env.REACT_APP_BACKEND_URL}/api/admin`;

export default function AdminPage() {
  const { user, loginWithGoogle, logout, refreshConfig } = useAuth();
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.is_admin) return;
    axios.get(`${API}/settings`).then((r) => setSettings(r.data)).catch((e) => setError(formatApiError(e?.response?.data?.detail)));
  }, [user]);

  const toggle = async (value) => {
    setSaving(true);
    try {
      const { data } = await axios.put(`${API}/settings`, { signup_enabled: value });
      setSettings((s) => ({ ...s, ...data }));
      refreshConfig();
      toast.success(value ? "Création de compte activée" : "Création de compte désactivée");
    } catch (e) {
      toast.error(formatApiError(e?.response?.data?.detail));
    }
    setSaving(false);
  };

  return (
    <div className="min-h-screen bg-[#131722] text-[#d1d4dc] flex items-center justify-center p-6" data-testid="admin-page">
      <div className="w-full max-w-md bg-[#1e222d] border border-[#2a2e39] rounded-lg overflow-hidden">
        <div className="px-5 h-14 flex items-center gap-3 border-b border-[#2a2e39]">
          <ShieldCheck size={18} className="text-[#2962ff]" />
          <h1 className="text-[15px] font-semibold flex-1">Administration</h1>
          <a href="/" className="text-[12px] text-[#787b86] hover:text-[#d1d4dc] flex items-center gap-1" data-testid="admin-back-link"><ArrowLeft size={12} /> Graphique</a>
        </div>
        <div className="p-5 space-y-4">
          {user === undefined && <div className="flex items-center gap-2 text-[#787b86] text-[13px]"><Loader2 size={14} className="animate-spin" /> Vérification de la session…</div>}
          {user === null && (
            <div className="space-y-3" data-testid="admin-login-required">
              <p className="text-[13px] text-[#b2b5be]">Cette page est réservée à l'administrateur. Connectez-vous avec le compte Google autorisé.</p>
              <button type="button" onClick={() => loginWithGoogle(`/${ADMIN_PATH}`)} data-testid="admin-google-login" className="w-full h-9 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[13px] font-semibold">Se connecter avec Google</button>
            </div>
          )}
          {user && !user.is_admin && (
            <div className="space-y-3" data-testid="admin-forbidden">
              <div className="flex items-center gap-2 text-[#f23645] text-[13px]"><ShieldOff size={16} /> Accès refusé</div>
              <p className="text-[12px] text-[#787b86]">Le compte <strong className="text-[#d1d4dc]">{user.email}</strong> ({user.provider === "google" ? "Google" : "e-mail"}) n'est pas l'administrateur configuré. L'accès requiert une connexion Google avec le compte administrateur.</p>
              <button type="button" onClick={async () => { await logout(); loginWithGoogle(`/${ADMIN_PATH}`); }} data-testid="admin-switch-account" className="h-8 px-3 rounded border border-[#2a2e39] hover:bg-[#2a2e39] text-[12px]">Changer de compte Google</button>
            </div>
          )}
          {user?.is_admin && (
            <div className="space-y-4" data-testid="admin-panel">
              <div className="text-[12px] text-[#787b86]">Connecté : <span className="text-[#d1d4dc]">{user.email}</span></div>
              {error && <div className="text-[12px] text-[#f23645]">{error}</div>}
              {settings && (
                <>
                  <div className="flex items-center justify-between rounded border border-[#2a2e39] px-4 py-3">
                    <div>
                      <div className="text-[13px] font-medium">Création de compte</div>
                      <div className="text-[11px] text-[#787b86]">Autoriser l'inscription par e-mail et par Google</div>
                    </div>
                    <Switch checked={settings.signup_enabled} disabled={saving} onCheckedChange={toggle} data-testid="admin-signup-toggle" className="data-[state=checked]:bg-[#2962ff]" />
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[12px]">
                    <div className="rounded border border-[#2a2e39] px-4 py-3"><div className="text-[#787b86]">Comptes</div><div className="text-[18px] font-semibold tabular-nums" data-testid="admin-users-count">{settings.users_count}</div></div>
                    <div className="rounded border border-[#2a2e39] px-4 py-3"><div className="text-[#787b86]">Statut</div><div className={`text-[13px] font-semibold ${settings.signup_enabled ? "text-[#089981]" : "text-[#f23645]"}`} data-testid="admin-signup-status">{settings.signup_enabled ? "Inscriptions ouvertes" : "Inscriptions fermées"}</div></div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
