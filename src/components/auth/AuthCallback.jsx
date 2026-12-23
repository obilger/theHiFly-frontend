import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/i18n/LanguageContext";
import { googleErrorKey } from "@/hooks/authMessages";
import { useAuth, consumeGoogleOAuthState } from "@/hooks/useAuth";

export const AuthCallback = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { handleGoogleAuthCode, setUser, config } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const state = params.get("state");
    const providerError = params.get("error");
    // Keep callback exchange URI identical to the one used to start OAuth.
    // Development must use the local frontend origin, not the backend production URI.
    const redirectUri = process.env.NODE_ENV === "development"
      ? `${window.location.origin}/auth/callback`
      : (config.google_redirect_uri || `${window.location.origin}/auth/callback`);

    if (providerError) {
      const pending = consumeGoogleOAuthState(state);
      if (pending) toast.error(t(googleErrorKey(providerError)));
      navigate("/chart", { replace: true });
      return;
    }

    if (!code || !state) {
      toast.error(t("auth.googleIncomplete"));
      navigate("/chart", { replace: true });
      return;
    }

    const pending = consumeGoogleOAuthState(state);
    if (!pending) {
      toast.error(t("auth.googleIncomplete"));
      navigate("/chart", { replace: true });
      return;
    }
    (async () => {
      try {
        const user = await handleGoogleAuthCode(code, redirectUri, pending.codeVerifier);
        toast.success(t("auth.welcomeUser", { name: user.name }));
        navigate(pending.returnPath, { replace: true });
        return;
      } catch (e) {
        if (e?.code === "ERR_CANCELED") return;
        setUser(null);
        toast.error(t(googleErrorKey(e?.response?.data?.detail)));
      }
      navigate("/chart", { replace: true });
    })();
  }, [handleGoogleAuthCode, setUser, navigate, location, config, t]);

  return (
    <div className="h-screen w-screen grid place-items-center bg-[#131722] text-[#787b86]" data-testid="auth-callback">
      <Loader2 className="animate-spin" />
    </div>
  );
};
