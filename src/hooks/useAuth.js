import { BACKEND_URL } from "@/lib/backendUrl";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { isNativeMobileApp, getNativePlatform, openExternalUrl, openGoogleAuthSession, createNativeOAuthPkce, addNativeGoogleOAuthCallbackListener, syncNativeSubscriptionUser } from "@/lib/nativeBridge";

const API = `${BACKEND_URL}/api/auth`;
axios.defaults.withCredentials = true;

// Attach Authorization and Bypass header if token is stored in localStorage
axios.interceptors.request.use((config) => {
  if (!config.headers) {
    config.headers = {};
  }
  config.headers["X-Client-App"] = "thehifly-app";

  if (typeof window !== "undefined") {
    const requestUrl = config.url || "";
    const isRefreshRequest =
      requestUrl.includes("/api/auth/refresh") || requestUrl.endsWith("/refresh");
    const token = localStorage.getItem("auth_access_token") || localStorage.getItem("auth_token");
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
});

// Setup interceptor for 401 response auto-refresh
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/api/auth/refresh") &&
      !originalRequest.url?.includes("/api/auth/login")
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => axios(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data: refData } = await axios.post(`${API}/refresh`);
        if (refData?.access_token) {
          localStorage.setItem("auth_access_token", refData.access_token);
          if (originalRequest.headers) {
            originalRequest.headers["Authorization"] = `Bearer ${refData.access_token}`;
          }
        }
        processQueue(null);
        return axios(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem("auth_access_token");
        localStorage.removeItem("auth_token");
        processQueue(refreshError);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const formatApiError = (detail) => {
  if (detail == null) return "An error occurred. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
};

const GOOGLE_OAUTH_STATE_KEY = "thehifly_google_oauth_state";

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

export const consumeGoogleOAuthState = (receivedState) => {
  const raw = localStorage.getItem(GOOGLE_OAUTH_STATE_KEY);
  localStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);
  if (!raw || !receivedState) throw new Error("Validation OAuth échouée : état de connexion manquant.");
  let stored;
  try { stored = JSON.parse(raw); } catch (_) { throw new Error("État OAuth invalide."); }
  if (stored.state !== receivedState || Date.now() - stored.createdAt > 10 * 60 * 1000) {
    throw new Error("Validation OAuth échouée ou expirée. Veuillez recommencer la connexion.");
  }
  const returnPath = typeof stored.returnPath === "string" && stored.returnPath.startsWith("/") && !stored.returnPath.startsWith("//")
    ? stored.returnPath : "/chart";
  return { codeVerifier: stored.codeVerifier, returnPath };
};
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(undefined);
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

  const checkAuth = useCallback(async (options = {}) => {
    if (nativeOAuthInProgressRef.current) return null;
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
      if (data?.access_token) {
        localStorage.setItem("auth_access_token", data.access_token);
      }
      setUser(data);
      return data;
    } catch {
      // Do not let a stale auth check undo a newer successful login.
      if (operationVersion !== authOperationRef.current) return null;
      // The Axios response interceptor already performs one refresh attempt
      // for a 401 and retries the original request on success. A second attempt
      // here would duplicate the refresh when that attempt fails.
      localStorage.removeItem("auth_access_token");
      localStorage.removeItem("auth_token");
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    axios.get(`${API}/config`).then((r) => setConfig(r.data)).catch(() => {});
    if (window.location.search?.includes("code=")) return;
    checkAuth();
  }, [checkAuth]);

  // Receive Google OAuth callbacks forwarded by the native iOS/Android wrapper.
  useEffect(() => {
    const onNativeOAuthCallback = async (event) => {
      const { code, state, error } = event.detail || {};
      if (error) {
        localStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);
        console.warn("[Auth] Google OAuth was cancelled or rejected:", error);
        return;
      }
      if (!code || !state) return;

      // Prevent a stale /me response from overwriting the completed login.
      nativeOAuthInProgressRef.current = true;
      authOperationRef.current += 1;
      try {
        const pending = consumeGoogleOAuthState(state);
        const redirectUri = event.detail?.redirect_uri || config.google_redirect_uri || "https://thehifly.com/auth/callback";
        const clientId = event.detail?.client_id || undefined;
        const { data } = await axios.post(`${API}/google`, {
          code,
          redirect_uri: redirectUri,
          code_verifier: pending.codeVerifier,
          ...(clientId ? { client_id: clientId } : {}),
        });
        if (data?.access_token) localStorage.setItem("auth_access_token", data.access_token);
        setUser(data);
        window.history.replaceState({}, "", pending.returnPath);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err) {
        setUser(null);
        console.error("[Auth] Native Google OAuth callback failed:", err);
        window.dispatchEvent(new CustomEvent("thehifly:auth-error", {
          detail: err?.response?.data?.detail || err?.message,
        }));
      } finally {
        nativeOAuthInProgressRef.current = false;
      }
    };
    return addNativeGoogleOAuthCallbackListener(onNativeOAuthCallback);
  }, [config.google_redirect_uri]);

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
      const { data } = await axios.post(`${API}/login`, { email, password });
      if (data?.access_token) {
        localStorage.setItem("auth_access_token", data.access_token);
      }
      setUser(data);
      return data;
    },
    register: (email, password, name) => axios.post(`${API}/register`, { email, password, name }).then((r) => r.data),
    joinWaitlist: (email, name = null, lang = "en") => axios.post(`${API}/waitlist`, { email, name, lang }).then((r) => r.data),
    resendVerification: (email) => axios.post(`${API}/resend-verification`, { email }).then((r) => r.data),
    forgotPassword: (email) => axios.post(`${API}/forgot-password`, { email }).then((r) => r.data),
    resetPassword: (token, password) => axios.post(`${API}/reset-password`, { token, password }).then((r) => r.data),
    handleGoogleAuthCode: async (code, redirectUri, codeVerifier) => {
      const { data } = await axios.post(`${API}/google`, {
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      });
      if (data?.access_token) localStorage.setItem("auth_access_token", data.access_token);
      authOperationRef.current += 1;
      setUser(data);
      return data;
    },
    updateProfile: async (profileData) => {
      const { data } = await axios.put(`${API}/profile`, profileData);
      setUser(data);
      return data;
    },
    logout: async () => {
      if (isNativeMobileApp()) {
        authOperationRef.current += 1;
        syncNativeSubscriptionUser(null);
        setUser(null);
      }
      try {
        await axios.post(`${API}/logout`);
      } finally {
        localStorage.removeItem("auth_access_token");
        localStorage.removeItem("auth_token");
      }
      setUser(null);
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
        } catch (configError) {
          console.error("[Auth] Unable to load Google OAuth configuration:", configError);
          alert("Impossible de récupérer la configuration Google auprès du backend. Vérifie la connexion au serveur puis réessaie.");
          return;
        }
      }

      const clientId = isNativeIOS ? authConfig.google_ios_client_id : authConfig.google_client_id;
      if (!clientId) {
        alert(isNativeIOS
          ? "Le backend a répondu, mais google_ios_client_id est absent de /api/auth/config. Vérifie la configuration du backend utilisé par l’application."
          : "Le backend a répondu, mais google_client_id est absent de /api/auth/config.");
        return;
      }

      // In local web development, use the origin of the running frontend.
      // The backend config may point at production and must not override localhost.
      const redirectUri = isNativeIOS
        ? "com.googleusercontent.apps." + (clientId.endsWith(".apps.googleusercontent.com") ? clientId.slice(0, -".apps.googleusercontent.com".length) : clientId) + ":/oauth2redirect/google"
        : (process.env.NODE_ENV === "development"
          ? `${window.location.origin}/auth/callback`
          : (authConfig.google_redirect_uri || `${window.location.origin}/auth/callback`));

      try {
        const { verifier, challenge, state } = await createPkcePair();
        const safeReturnPath = typeof returnPath === "string" && returnPath.startsWith("/") && !returnPath.startsWith("//")
          ? returnPath : "/chart";
        localStorage.setItem(GOOGLE_OAUTH_STATE_KEY, JSON.stringify({
          state,
          codeVerifier: verifier,
          returnPath: safeReturnPath,
          createdAt: Date.now(),
        }));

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
            localStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);
          }
        } else if (isNativeMobileApp()) {
          await openExternalUrl(googleAuthUrl);
        } else {
          window.location.href = googleAuthUrl;
        }
      } catch (error) {
        localStorage.removeItem(GOOGLE_OAUTH_STATE_KEY);
        console.error("[Auth] Unable to start Google OAuth:", error);
        alert(error?.message || "Impossible de démarrer la connexion Google.");
      }
    },
  }), [user, config]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
