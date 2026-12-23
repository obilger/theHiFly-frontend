import { safeArticleUrl } from "./safeArticleUrl";
/**
 * Utility to communicate with the native mobile app container (Expo / React Native WebView).
 * Supports native RevenueCat In-App Purchases (StoreKit on iOS / Google Play Billing on Android).
 */

export const isNativeMobileApp = () => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.IS_THEHIFLY_NATIVE_APP ||
    window.ReactNativeWebView ||
    (navigator.userAgent && /theHiFly-Mobile/i.test(navigator.userAgent))
  );
};

export const triggerNativeHaptic = () => {
  if (typeof window === 'undefined') return false;
  if (window.ReactNativeWebView?.postMessage) {
    try {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'HAPTIC_IMPACT',
        payload: { style: 'light' },
      }));
      return true;
    } catch (_) {}
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { return navigator.vibrate(35); } catch (_) {}
  }
  return false;
};

export const getNativePlatform = () => {
  if (typeof window === 'undefined') return null;
  if (window.THEHIFLY_NATIVE_PLATFORM) return window.THEHIFLY_NATIVE_PLATFORM;
  if (navigator.userAgent) {
    if (/theHiFly-Mobile-iOS/i.test(navigator.userAgent) || /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      return 'ios';
    }
    if (/theHiFly-Mobile-Android/i.test(navigator.userAgent) || /Android/i.test(navigator.userAgent)) {
      return 'android';
    }
  }
  return null;
};

let callbackIdCounter = 0;
const pendingCallbacks = new Map();
const pendingGoogleOAuthCallbacks = [];
const googleOAuthCallbackListeners = new Set();

// Deliver OAuth callbacks only after the auth provider has registered its listener.
// This prevents a callback received during WebView startup from being silently lost.
const dispatchGoogleOAuthCallback = (payload) => {
  if (googleOAuthCallbackListeners.size === 0) {
    pendingGoogleOAuthCallbacks.push(payload);
    return;
  }
  googleOAuthCallbackListeners.forEach((listener) => {
    try {
      listener({ detail: payload });
    } catch (error) {
      console.error('[NativeBridge] Google OAuth callback listener failed:', error);
    }
  });
};

export const addNativeGoogleOAuthCallbackListener = (listener) => {
  googleOAuthCallbackListeners.add(listener);
  while (pendingGoogleOAuthCallbacks.length > 0) {
    const payload = pendingGoogleOAuthCallbacks.shift();
    try {
      listener({ detail: payload });
    } catch (error) {
      console.error('[NativeBridge] Queued Google OAuth callback failed:', error);
    }
  }
  return () => googleOAuthCallbackListeners.delete(listener);
};

// Global callback receiver invoked via webView.injectJavaScript from the mobile wrapper.
if (typeof window !== 'undefined') {
  window.__THEHIFLY_NATIVE_BRIDGE_CALLBACK = (response) => {
    if (!response) return;
    if (response.type === 'GOOGLE_OAUTH_CALLBACK') {
      dispatchGoogleOAuthCallback(response.payload || {});
      return;
    }
    if (!response.actionId) return;
    const resolver = pendingCallbacks.get(response.actionId);
    if (resolver) {
      pendingCallbacks.delete(response.actionId);
      resolver(response);
    }
  };

  // Drain messages injected by the native wrapper before this module loaded.
  const pendingNativeMessages = window.__THEHIFLY_PENDING_NATIVE_MESSAGES || [];
  delete window.__THEHIFLY_PENDING_NATIVE_MESSAGES;
  pendingNativeMessages.forEach((message) => {
    window.__THEHIFLY_NATIVE_BRIDGE_CALLBACK(message);
  });
}

/**
 * Sends a message to the native wrapper and awaits its response.
 */
export const postNativeBridgeMessage = (type, payload = {}, timeoutMs = 0) => {
  return new Promise((resolve, reject) => {
    if (!isNativeMobileApp() || !window.ReactNativeWebView?.postMessage) {
      return reject(new Error('Native mobile bridge is not available.'));
    }

    const actionId = `native_${Date.now()}_${++callbackIdCounter}`;
    let timer = null;

    if (timeoutMs && timeoutMs > 0) {
      timer = setTimeout(() => {
        pendingCallbacks.delete(actionId);
        reject(new Error(`Native bridge timeout for action ${type}`));
      }, timeoutMs);
    }

    pendingCallbacks.set(actionId, (response) => {
      if (timer) clearTimeout(timer);
      resolve(response);
    });

    try {
      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          type,
          actionId,
          payload,
        })
      );
    } catch (err) {
      if (timer) clearTimeout(timer);
      pendingCallbacks.delete(actionId);
      reject(err);
    }
  });
};

const versionString = (value) => typeof value === "string" && value.trim() ? value.trim() : null;

export const getNativeAppInfo = async () => {
  try {
    const response = await postNativeBridgeMessage("GET_NATIVE_APP_INFO", {}, 2000);
    if (response?.type !== "NATIVE_APP_INFO_RESULT" || !response.success) return null;
    return {
      appVersion: versionString(response.appVersion),
      buildVersion: versionString(response.buildVersion),
    };
  } catch {
    // Older wrappers may not reply to this action.
    return null;
  }
};

// Older native builds cannot confirm the RevenueCat account before a store action.
const hasSubscriptionIdentityBridge = () =>
  typeof window !== "undefined" && window.THEHIFLY_NATIVE_SUBSCRIPTIONS_V2 === true;

export const syncNativeSubscriptionUser = (appUserId) => {
  if (!hasSubscriptionIdentityBridge()) return;
  return postNativeBridgeMessage("SYNC_NATIVE_SUBSCRIPTION_USER", { appUserId }, 15000)
    .then(({ errorCode }) => {
      if (errorCode) console.warn("[NativeSubscriptions]", errorCode);
    })
    .catch(() => console.warn("[NativeSubscriptions] identity_bridge_unavailable"));
};

/**
 * Trigger native In-App Purchase via StoreKit (iOS) or Google Play (Android).
 * Timeout is disabled (0) to allow the user full time to interact with Apple StoreKit / Test Store modal.
 */
export const purchaseNativePackage = async (planType, appUserId) => {
  if (!hasSubscriptionIdentityBridge()) return { success: false, errorCode: "unsupported_runtime" };
  const result = await postNativeBridgeMessage('PURCHASE_NATIVE_PACKAGE', {
    planType,
    appUserId,
  }, 0);
  return result;
};

/**
 * Trigger native In-App Purchase restoration.
 * Timeout is disabled (0) while waiting for App Store credentials / Apple ID prompt.
 */
export const restoreNativePurchases = async (appUserId) => {
  if (!hasSubscriptionIdentityBridge()) return { success: false, errorCode: "unsupported_runtime" };
  const result = await postNativeBridgeMessage('RESTORE_NATIVE_PURCHASES', { appUserId }, 0);
  return result;
};

/**
 * Request native RevenueCat offerings.
 */
export const getNativeOfferings = async (appUserId) => {
  if (!hasSubscriptionIdentityBridge()) return { success: false, errorCode: "unsupported_runtime" };
  const result = await postNativeBridgeMessage('GET_NATIVE_OFFERINGS', { appUserId }, 15000);
  return result;
};

/**
 * Generate OAuth PKCE material in the native runtime. This works even when
 * the WebView loads a local HTTP development origin without WebCrypto.
 */
export const createNativeOAuthPkce = async () => {
  return postNativeBridgeMessage('CREATE_OAUTH_PKCE', {}, 10000);
};

/**
 * Opens a URL in the device's native default browser (Safari / Chrome) when running inside the mobile app,
 * or falls back to window.open(url, '_blank') in standard web environments.
 */
export const openGoogleAuthSession = async (url, redirectUri) => {
  if (!isNativeMobileApp() || getNativePlatform() !== 'ios') {
    throw new Error('Native iOS authentication session is unavailable.');
  }
  const result = await postNativeBridgeMessage(
    'OPEN_AUTH_SESSION',
    { url, redirectUri },
    0
  );
  if (!result?.success) {
    throw new Error(result?.error || 'Unable to open Google authentication session.');
  }
  return { type: result.resultType || 'dismiss' };
};

export const openExternalUrl = async (value) => {
  const url = safeArticleUrl(value);
  if (!url) return;
  if (isNativeMobileApp()) {
    try {
      const result = await postNativeBridgeMessage('OPEN_EXTERNAL_URL', { url }, 4000);
      return result;
    } catch (err) {
      // If the bridge message times out or fails, fall back to window.open
      console.warn('[NativeBridge] Failed to open external URL via bridge, falling back to window.open:', err);
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};
