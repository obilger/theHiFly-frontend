import { toast } from "sonner";
import { useTranslation } from "@/i18n/LanguageContext";
import { googleErrorKey } from "./authMessages";
import { rememberGoogleOAuthState, takeMatchingGoogleOAuthState } from "./googleOAuthState";
import { createAuthReplayBoundary } from "./authReplayBoundary";
import { createBrowserCredentialPolicy, userWithoutCredentials } from "./browserCredentialPolicy";
import { BACKEND_URL } from "@/lib/backendUrl";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { isNativeMobileApp, getNativePlatform, openExternalUrl, openGoogleAuthSession, createNativeOAuthPkce, addNativeGoogleOAuthCallbackListener, syncNativeSubscriptionUser } from "@/lib/nativeBridge";

const API = `${BACKEND_URL}/api/auth`;
const credentials = typeof window !== "undefined"
  ? createBrowserCredentialPolicy(window.localStorage, isNativeMobileApp)
  : null;
axios.defaults.withCredentials = true;
const authReplay = createAuthReplayBoundary();
export const invalidateAuthReplay = authReplay.invalidate;

// Normal browsers rely on HttpOnly cookies. Keep the existing native-only fallback.
axios.interceptors.request.use((config) => {
  if (!authReplay.stamp(config)) throw new axios.CanceledError("Session changed or request cancelled");
  if (!config.headers) {
    config.headers = {};
  }
  config.headers["X-Client-App"] = "thehifly-app";

  if (typeof window !== "undefined") {
    const requestUrl = config.url || "";
    const isRefreshRequest =
      requestUrl.includes("/api/auth/refresh") || requestUrl.endsWith("/refresh");
    const token = credentials?.readNativeAccessToken();
    // Refresh requests must use the HttpOnly refresh_token cookie, never an access token.
    if (token && !isRefreshRequest && !config.headers["Authorization"]) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    const bypassToken = localStorage.getItem("maintenance_bypass_token");
    if (bypassToken && !config.headers["X-Bypass-Token"]) {
      config.headers["X-Bypass-Token"] = bypassToken;
    }
  }
  return config;
}, (error) => { throw error; }, { synchronous: true });

// Coalesce refreshes only within the session that sent the request.
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    if (
      error.response?.status !== 401 || !request || request._retry ||
      request.url?.includes("/api/auth/refresh") ||
      request.url?.includes("/api/auth/login") ||
      request.url?.includes("/api/auth/logout")
    ) throw error;
    if (!authReplay.isCurrent(request)) throw new axios.CanceledError("Session changed or request cancelled");

    request._retry = true;
    const token = await authReplay.refresh(async (signal) => {
      try {
        const { data } = await axios.post(`${API}/refresh`, undefined, { signal });
        if (signal.aborted) return null;
        return credentials?.acceptAccessToken(data?.access_token) || null;
      } catch (refreshError) {
        if (!signal.aborted) {
          credentials?.clear();
        }
        throw refreshError;
      }
    });

    if (!authReplay.isCurrent(request)) throw new axios.CanceledError("Session changed or request cancelled");
    if (token && request.headers) request.headers["Authorization"] = `Bearer ${token}`;
    return axios(request);
  }
);

export const formatApiError = (detail) => {
  if (detail == null) return "An error occurred. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
};

const toBase64Url = (bytes) => {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const createPkcePair = async () => {
  if (isNativeMobileApp()) {
    const result = await createNativeOAuthPkce();
    if (!result?.success || !result.verifier || !result.challenge || !result.state) {
      throw new Error(result?.error || "Impossible de générer les clés OAuth sécurisées sur l'appareil.");
    }
    return { verifier: result.verifier, challenge: result.challenge, state: result.state };
  }

  if (!window.crypto?.getRandomValues || !window.crypto?.subtle) {
    throw new Error("Secure OAuth is unavailable in this browser. Please use HTTPS and retry.");
  }
  const random = new Uint8Array(32);
  window.crypto.getRandomValues(random);
  const verifier = toBase64Url(random);
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const stateBytes = new Uint8Array(24);
  window.crypto.getRandomValues(stateBytes);
  return { verifier, challenge: toBase64Url(new Uint8Array(digest)), state: toBase64Url(stateBytes) };
};

export const consumeGoogleOAuthState = (receivedState) =>
  takeMatchingGoogleOAuthState(localStorage, receivedState);
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Keep the native listener stable while using the latest language on return.
  const { t } = useTranslation();
  const translate = useRef(t);
  useLayoutEffect(() => { translate.current = t; }, [t]);

  const [user, setUserState] = useState(undefined);
  const owner = useRef(undefined);
  const setUser = useCallback((nextUser) => {
    const nextOwner = nextUser?.user_id ?? null;
    if (owner.current !== nextOwner) {
      owner.current = nextOwner;
      invalidateAuthReplay();
    }
    setUserState(nextUser);
  }, []);
  const subscriptionUserId = user === undefined ? undefined : user?.user_id ?? null;
  useLayoutEffect(() => {
    if (subscriptionUserId !== undefined) syncNativeSubscriptionUser(subscriptionUserId);
  }, [subscriptionUserId]);
  const [config, setConfig] = useState({ signup_enabled: true, google_client_id: "", google_redirect_uri: "" });
  const [bypassToken, setBypassTokenState] = useState(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const qToken = urlParams.get("bypass_token");
      if (qToken) {
        localStorage.setItem("maintenance_bypass_token", qToken);
        return qToken;
      }
      return localStorage.getItem("maintenance_bypass_token");
    }
    return null;
  });

  const lastCheckAuthTimeRef = useRef(0);
  // Ignore /me responses started before an OAuth/login operation completed.
  // Returning from the external iOS browser can trigger a visibility check at
  // the same time as the native OAuth callback; an older 401 must not overwrite
  // the newly authenticated user with null.
  const authOperationRef = useRef(0);
  const nativeOAuthInProgressRef = useRef(false);
  const logoutInProgressRef = useRef(false);

  const checkAuth = useCallback(async (options = {}) => {
    if (nativeOAuthInProgressRef.current || logoutInProgressRef.current) return null;
    const operationVersion = authOperationRef.current;
    const { minInterval = 0 } = options;
    const now = Date.now();
    if (minInterval > 0 && now - lastCheckAuthTimeRef.current < minInterval) {
      return;
    }
    lastCheckAuthTimeRef.current = now;

    try {
      const { data } = await axios.get(`${API}/me`);
      if (operationVersion !== authOperationRef.current) return null;
      credentials?.acceptAccessToken(data?.access_token);
      const authenticated = userWithoutCredentials(data);
      setUser(authenticated);
      return authenticated;
    } catch {
      // Do not let a stale auth check undo a newer successful login.
      if (operationVersion !== authOperationRef.current) return null;
      // The Axios response interceptor already performs one refresh attempt
      // for a 401 and retries the original request on success. A second attempt
      // here would duplicate the refresh when that attempt fails.
      credentials?.clear();
      setUser(null);
      return null;
    }
  }, [setUser]);

  useEffect(() => {
    credentials?.clearLegacyBrowserTokens();
    axios.get(`${API}/config`).then((r) => setConfig(r.data)).catch(() => {});
    if (window.location.search?.includes("code=")) return;
    checkAuth();
  }, [checkAuth]);

  // Receive Google OAuth callbacks forwarded by the native iOS/Android wrapper.
  useEffect(() => {
    const onNativeOAuthCallback = async (event) => {
      const { code, state, error } = event.detail || {};
      if (!code && !error) return;
      const pending = consumeGoogleOAuthState(state);
      if (!pending) return;
      if (error) {
        toast.error(translate.current(googleErrorKey(error)));
        return;
      }

      // Prevent a stale /me response from overwriting the completed login.
      nativeOAuthInProgressRef.current = true;
      const operationVersion = ++authOperationRef.current;
      invalidateAuthReplay();
      try {
        const redirectUri = event.detail?.redirect_uri || config.google_redirect_uri || "https://thehifly.com/auth/callback";
        const clientId = event.detail?.client_id || undefined;
        const { data } = await axios.post(`${API}/google`, {
          code,
          redirect_uri: redirectUri,
          code_verifier: pending.codeVerifier,
          ...(clientId ? { client_id: clientId } : {}),
        });
        if (operationVersion !== authOperationRef.current) return;
        invalidateAuthReplay();
        credentials?.acceptAccessToken(data?.access_token);
        setUser(userWithoutCredentials(data));
        window.history.replaceState({}, "", pending.returnPath);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err) {
        if (operationVersion !== authOperationRef.current) return;
        setUser(null);
        toast.error(translate.current(googleErrorKey(err?.response?.data?.detail)));
      } finally {
        nativeOAuthInProgressRef.current = false;
      }
    };
    return addNativeGoogleOAuthCallbackListener(onNativeOAuthCallback);
  }, [config.google_redirect_uri, setUser]);

  // Automatically verify auth session when window/tab regains focus or visibility
  useEffect(() => {
    const handleActive = () => {
      if (document.visibilityState === "visible") {
        checkAuth({ minInterval: 10000 });
      }
    };

    document.addEventListener("visibilitychange", handleActive);
    window.addEventListener("focus", handleActive);

    return () => {
      document.removeEventListener("visibilitychange", handleActive);
      window.removeEventListener("focus", handleActive);
    };
  }, [checkAuth]);

  const value = useMemo(() => ({
    user,
    config,
    bypassToken,
    setUser,
    checkAuth,
    refreshConfig: () => axios.get(`${API}/config`).then((r) => setConfig(r.data)),
    login: async (email, password) => {
      const operationVersion = ++authOperationRef.current;
      invalidateAuthReplay();
      const { data } = await axios.post(`${API}/login`, { email, password });
      if (operationVersion !== authOperationRef.current) throw new axios.CanceledError("Session changed");
      invalidateAuthReplay();
      credentials?.acceptAccessToken(data?.access_token);
      const authenticated = userWithoutCredentials(data);
      setUser(authenticated);
      return authenticated;
    },
    register: (email, password, name) => axios.post(`${API}/register`, { email, password, name }).then((r) => r.data),
    joinWaitlist: (email, name = null, lang = "en") => axios.post(`${API}/waitlist`, { email, name, lang }).then((r) => r.data),
    resendVerification: (email) => axios.post(`${API}/resend-verification`, { email }).then((r) => r.data),
    forgotPassword: (email) => axios.post(`${API}/forgot-password`, { email }).then((r) => r.data),
    resetPassword: (token, password) => axios.post(`${API}/reset-password`, { token, password }).then((r) => r.data),
    handleGoogleAuthCode: async (code, redirectUri, codeVerifier) => {
      const operationVersion = ++authOperationRef.current;
      invalidateAuthReplay();
      const { data } = await axios.post(`${API}/google`, {
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      });
      if (operationVersion !== authOperationRef.current) throw new axios.CanceledError("Session changed");
      invalidateAuthReplay();
      credentials?.acceptAccessToken(data?.access_token);
      const authenticated = userWithoutCredentials(data);
      setUser(authenticated);
      return authenticated;
    },
    updateProfile: async (profileData) => {
      const operationVersion = authOperationRef.current;
      const requestOwner = owner.current;
      const { data } = await axios.put(`${API}/profile`, profileData);
      if (operationVersion !== authOperationRef.current || requestOwner !== owner.current) {
        throw new axios.CanceledError("Session changed");
      }
      setUser(data);
      return data;
    },
    logout: async () => {
      if (logoutInProgressRef.current) return false;
      logoutInProgressRef.current = true;
      const operationVersion = ++authOperationRef.current; // Ignore session checks started before logout.
      invalidateAuthReplay();
      if (isNativeMobileApp()) {
        syncNativeSubscriptionUser(null);
        setUser(null);
      }
      let confirmed = false;
      try {
        const { data } = await axios.post(`${API}/logout`);
        confirmed = data?.ok === true;
      } catch {
        // Keep local cleanup even when the server could not confirm revocation.
      } finally {
        if (operationVersion === authOperationRef.current) {
          invalidateAuthReplay();
          credentials?.clear();
          setUser(null);
        }
        logoutInProgressRef.current = false;
      }
      if (!confirmed && operationVersion === authOperationRef.current) {
        toast.error(translate.current("auth.logoutUnconfirmed"));
      }
      return confirmed;
    },
    loginWithGoogle: async (returnPath = "/chart") => {
      const isNativeIOS = isNativeMobileApp() && getNativePlatform() === "ios";
      let authConfig = config;

      // Refresh config if its asynchronous initial request has not completed.
      const requiredClientId = isNativeIOS ? "google_ios_client_id" : "google_client_id";
      if (!authConfig?.[requiredClientId]) {
        try {
          const { data } = await axios.get(`${API}/config`);
          authConfig = data || {};
          setConfig(authConfig);
        } catch {
          alert(translate.current("auth.googleConfigFailed"));
          return;
        }
      }

      const clientId = isNativeIOS ? authConfig.google_ios_client_id : authConfig.google_client_id;
      if (!clientId) {
        alert(translate.current("auth.googleUnavailable"));
        return;
      }

      // In local web development, use the origin of the running frontend.
      // The backend config may point at production and must not override localhost.
      const redirectUri = isNativeIOS
        ? "com.googleusercontent.apps." + (clientId.endsWith(".apps.googleusercontent.com") ? clientId.slice(0, -".apps.googleusercontent.com".length) : clientId) + ":/oauth2redirect/google"
        : (process.env.NODE_ENV === "development"
          ? `${window.location.origin}/auth/callback`
          : (authConfig.google_redirect_uri || `${window.location.origin}/auth/callback`));

      let startedState;
      try {
        const { verifier, challenge, state } = await createPkcePair();
        startedState = state;
        const safeReturnPath = typeof returnPath === "string" && returnPath.startsWith("/") && !returnPath.startsWith("//")
          ? returnPath : "/chart";
        rememberGoogleOAuthState(localStorage, {
          state,
          codeVerifier: verifier,
          returnPath: safeReturnPath,
          createdAt: Date.now(),
        });

        const params = new URLSearchParams({
          response_type: "code",
          client_id: clientId,
          redirect_uri: redirectUri,
          scope: "openid email profile",
          state,
          code_challenge: challenge,
          code_challenge_method: "S256",
          prompt: "select_account",
        });
        const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

        if (isNativeIOS) {
          const authResult = await openGoogleAuthSession(googleAuthUrl, redirectUri);
          if (authResult.type !== "success" && authResult.type !== "opened") {
            consumeGoogleOAuthState(startedState);
          }
        } else if (isNativeMobileApp()) {
          await openExternalUrl(googleAuthUrl);
        } else {
          window.location.href = googleAuthUrl;
        }
      } catch (error) {
        consumeGoogleOAuthState(startedState);
        alert(translate.current(googleErrorKey(error?.message)));
      }
    },
  }), [user, config, setUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
