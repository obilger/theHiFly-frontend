import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { formatApiError, consumeGoogleOAuthState } from "@/hooks/useAuth";

export const AuthCallback = () => {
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
      localStorage.removeItem("thehifly_google_oauth_state");
      toast.error(providerError === "access_denied" ? "Connexion Google annulée." : providerError);
      navigate("/chart", { replace: true });
      return;
    }

    if (!code || !state) {
      toast.error("Code d'autorisation introuvable");
      navigate("/chart", { replace: true });
      return;
    }

    (async () => {
      try {
        const pending = consumeGoogleOAuthState(state);
        const user = await handleGoogleAuthCode(code, redirectUri, pending.codeVerifier);
        toast.success(`Connecté en tant que ${user.name}`);
        navigate(pending.returnPath, { replace: true });
        return;
      } catch (e) {
        setUser(null);
        toast.error(formatApiError(e?.response?.data?.detail));
      }
      navigate("/chart", { replace: true });
    })();
  }, [handleGoogleAuthCode, setUser, navigate, location, config]);

  return (
    <div className="h-screen w-screen grid place-items-center bg-[#131722] text-[#787b86]" data-testid="auth-callback">
      <Loader2 className="animate-spin" />
    </div>
  );
};
