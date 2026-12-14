import { BACKEND_URL } from "@/lib/backendUrl";
import { useState, useEffect, useCallback, useLayoutEffect, useMemo } from "react";
import axios from "axios";
import { Purchases } from "@revenuecat/purchases-js";
import { useAuth } from "./useAuth";
import { isNativeMobileApp, getNativeOfferings } from "@/lib/nativeBridge";

const API = `${BACKEND_URL}/api/subscription`;

const emptyView = { subStatus: null, offerings: null, loading: false };
let webIdentityQueue = Promise.resolve();

function configureWebPurchases(apiKey, userId, signal) {
  const operation = webIdentityQueue.then(async () => {
    if (signal.aborted) return;
    if (!Purchases.isConfigured()) {
      Purchases.configure({ apiKey, appUserId: userId });
    } else {
      const instance = Purchases.getSharedInstance();
      if (instance.getAppUserId() !== userId) await instance.changeUser(userId);
    }
  });
  webIdentityQueue = operation.catch(() => {});
  return operation;
}

export function useSubscription() {
  const { user } = useAuth();
  const appUserId = user?.user_id ?? null;
  const account = useMemo(() => ({ id: appUserId }), [appUserId]);
  const [snapshot, setSnapshot] = useState(null);
  const { subStatus, offerings, loading } = snapshot?.account === account ? snapshot : emptyView;

  useLayoutEffect(() => {
    const controller = new AbortController();
    account.signal = controller.signal;
    account.lastFetchTime = null;
    account.pending = 0;
    account.status = null;
    return () => controller.abort();
  }, [account]);

  const publish = useCallback((signal, changes) => {
    if (signal.aborted) return;
    setSnapshot((previous) => {
      if (signal.aborted) return previous;
      const view = previous?.account === account ? previous : emptyView;
      return { ...view, ...changes, account };
    });
  }, [account]);

  const fetchOfferings = useCallback(async () => {
    const signal = account.signal;
    if (!signal || signal.aborted) return;
    if (isNativeMobileApp()) {
      if (!account.id) return;
      try {
        const result = await getNativeOfferings(account.id);
        if (signal.aborted) return;
        if (!result?.success) {
          if (result?.errorCode) console.warn("[NativeSubscriptions]", result.errorCode);
          publish(signal, { offerings: { nativeErrorCode: result?.errorCode || "offerings_failure" } });
          return;
        }

        const packages = result.offerings.availablePackages.map(({ identifier, packageType, product }) => ({
          identifier,
          plan_type: packageType === "ANNUAL" ? "annual" : "monthly",
          price: product?.price,
          price_string: product?.priceString,
        }));
        publish(signal, { offerings: { current: { identifier: result.offerings.identifier, packages } } });
      } catch {
        publish(signal, { offerings: { nativeErrorCode: "offerings_failure" } });
      }
      return;
    }
    try {
      // 1. Try fetching backend offerings endpoint first
      const { data } = await axios.get(`${API}/offerings`, { signal });
      if (signal.aborted) return;

      // 2. If backend has public RevenueCat API key (rcb_...), initialize Purchases JS SDK on client
      const apiKey = data?.apiKey || process.env.REACT_APP_REVENUECAT_PUBLIC_KEY;
      const userId = account.id || "anonymous_user";

      if (apiKey && apiKey.startsWith("rcb_")) {
        try {
          await configureWebPurchases(apiKey, userId, signal);
          if (signal.aborted) return;
          const rcOfferings = await Purchases.getSharedInstance().getOfferings();
          if (signal.aborted) return;
          if (rcOfferings?.current) {
            const currentObj = rcOfferings.current;
            const availablePkgs = currentObj.availablePackages || [];

            const parsedPackages = availablePkgs.map((pkg) => {
              const pkgId = (pkg.identifier || "").toLowerCase();
              const isAnnual = pkgId.includes("annual") || pkgId.includes("year") || pkg.packageType === "ANNUAL";
              const price = pkg.rcBillingProduct?.currentPrice?.amount ? pkg.rcBillingProduct.currentPrice.amount / 100 : (pkg.product?.price || null);
              const priceStr = pkg.rcBillingProduct?.currentPrice?.formattedPrice || pkg.product?.priceString || (price ? `${price} €` : "");

              return {
                identifier: pkg.identifier,
                plan_type: isAnnual ? "annual" : "monthly",
                title: isAnnual ? "Annual" : "Monthly",
                price: price,
                price_string: priceStr,
                period: isAnnual ? "1 year" : "1 month",
                unit_price_string: isAnnual && price ? `${(price / 12).toFixed(2)} € / month` : priceStr,
                savings: isAnnual ? "-37% Savings" : null,
                rcPackage: pkg,
              };
            });

            publish(signal, {
              offerings: { current: { identifier: currentObj.identifier, packages: parsedPackages } },
            });
            return;
          }
        } catch (sdkErr) {
          if (!signal.aborted) console.warn("Purchases JS SDK offerings fetch failed, fallback to API data:", sdkErr);
        }
      }

      publish(signal, { offerings: data });
    } catch (err) {
      if (!signal.aborted) console.error("Failed to fetch offerings:", err);
    }
  }, [account, publish]);

  const requestStatus = useCallback(async (request, { silent = false, errorMessage, rethrow = false }) => {
    const signal = account.signal;
    if (!account.id || !signal || signal.aborted) return null;
    if (!silent) {
      account.pending++;
      publish(signal, { loading: true });
    }
    try {
      const { data } = await request(signal);
      if (signal.aborted) return null;
      account.status = data;
      publish(signal, { subStatus: data });
      return data;
    } catch (err) {
      if (signal.aborted) return null;
      console.error(errorMessage, err);
      if (rethrow) throw err;
      return null;
    } finally {
      if (!silent && !signal.aborted) {
        account.pending--;
        publish(signal, { loading: account.pending > 0 });
      }
    }
  }, [account, publish]);

  const fetchStatus = useCallback(({ silent = false, minInterval = 0 } = {}) => {
    if (!account.id || !account.signal || account.signal.aborted) return Promise.resolve(null);
    const now = Date.now();
    if (minInterval > 0 && account.lastFetchTime !== null && now - account.lastFetchTime < minInterval) {
      return Promise.resolve(account.status);
    }
    account.lastFetchTime = now;
    return requestStatus((signal) => axios.get(`${API}/status`, { signal }), {
      silent, errorMessage: "Failed to fetch subscription status:",
    });
  }, [account, requestStatus]);

  const syncRevenueCat = useCallback((syncPayload = null) => {
    const payload = typeof syncPayload === "string"
      ? { app_user_id: syncPayload }
      : (syncPayload || {});
    return requestStatus((signal) => axios.post(`${API}/sync`, payload, { signal }), {
      errorMessage: "Failed to sync RevenueCat:",
    });
  }, [requestStatus]);

  const cancelSubscription = useCallback(() =>
    requestStatus((signal) => axios.post(`${API}/cancel`, undefined, { signal }), {
      errorMessage: "Failed to cancel subscription:", rethrow: true,
    }), [requestStatus]);

  const reactivateSubscription = useCallback(() =>
    requestStatus((signal) => axios.post(`${API}/reactivate`, undefined, { signal }), {
      errorMessage: "Failed to reactivate subscription:", rethrow: true,
    }), [requestStatus]);

  useEffect(() => {
    fetchOfferings();
    fetchStatus();
  }, [fetchOfferings, fetchStatus]);

  // Automatic silent check when tab/window becomes visible or regains focus
  useEffect(() => {
    if (!appUserId) return;

    const handleActive = () => {
      if (document.visibilityState === "visible") {
        // Debounce/throttle to at most once every 15 seconds on focus/visibility change
        fetchStatus({ silent: true, minInterval: 15000 });
      }
    };

    document.addEventListener("visibilitychange", handleActive);
    window.addEventListener("focus", handleActive);

    return () => {
      document.removeEventListener("visibilitychange", handleActive);
      window.removeEventListener("focus", handleActive);
    };
  }, [appUserId, fetchStatus]);

  const showPaywall = Boolean(appUserId && subStatus && !subStatus.has_access);

  return {
    subStatus,
    offerings,
    loading,
    showPaywall,
    fetchStatus,
    syncRevenueCat,
    cancelSubscription,
    reactivateSubscription,
  };
}
