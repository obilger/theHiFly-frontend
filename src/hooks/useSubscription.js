import { BACKEND_URL } from "@/lib/backendUrl";
import { useState, useEffect, useCallback, useLayoutEffect, useMemo } from "react";
import axios from "axios";
import { Purchases } from "@revenuecat/purchases-js";
import { useAuth } from "./useAuth";
import { entitlementExpired, entitlementRecheckDelay, entitlementTiming } from "./subscriptionAccessTiming";
import { isNativeMobileApp, getNativeOfferings } from "@/lib/nativeBridge";

const API = `${BACKEND_URL}/api/subscription`;

const RENEWAL_RETRY_MS = 5 * 60 * 1000;
const MAX_RENEWAL_CHECKS = 3;

async function reconcileRenewal(account, signal, data) {
  const expiry = data.subscription_expires_at;
  const expired = data.status === "subscription_expired" ||
    (data.status === "trialing" && data.subscription_remaining_ms === 0);
  if (!expiry || !expired || data.has_legacy_access) return data;

  if (account.renewal?.expiry !== expiry) {
    account.renewal = { expiry, attempts: 0, next: 0, pending: null };
  }
  const check = account.renewal;
  if (check.pending) return (await check.pending) ?? data;
  if (check.attempts >= MAX_RENEWAL_CHECKS || performance.now() < check.next) return data;
  check.startedAt = performance.now();
  check.attempts++;
  check.next = performance.now() + RENEWAL_RETRY_MS;
  // Share the in-flight check with overlapping focus and profile reads.
  check.pending = axios.post(API + "/sync", { automatic: true }, { signal, timeout: 12000 })
    .then((response) => response.data)
    .catch(() => null)
    .finally(() => { check.pending = null; });
  return (await check.pending) ?? data;
}

const emptyView = { subStatus: null, offerings: null, loading: false, confirmedAccess: false, accessTiming: null };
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
  const { subStatus, offerings, loading, confirmedAccess, accessTiming } = snapshot?.account === account ? snapshot : emptyView;

  useLayoutEffect(() => {
    const controller = new AbortController();
    account.signal = controller.signal;
    account.lastFetchTime = null;
    account.renewal = null;
    account.pending = 0;
    account.status = null;
    account.statusRequest = 0;
    account.accessTiming = null;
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

      publish(signal, { offerings: data || {} });
    } catch (err) {
      if (!signal.aborted) {
        console.error("Failed to fetch offerings:", err);
        publish(signal, { offerings: {} });
      }
    }
  }, [account, publish]);

  const requestStatus = useCallback(async (request, { silent = false, errorMessage, verify = false }) => {
    const signal = account.signal;
    if (!account.id || !signal || signal.aborted) return null;
    const requestId = ++account.statusRequest;
    const requestStartedAt = performance.now();
    if (!silent) {
      account.pending++;
      publish(signal, { loading: true });
    }
    try {
      const response = await request(signal);
      if (signal.aborted || requestId !== account.statusRequest) return null;
      const data = verify ? await reconcileRenewal(account, signal, response.data) : response.data;
      if (signal.aborted || requestId !== account.statusRequest) return null;
      // A shared provider request can predate the latest profile read.
      const startedAt = data !== response.data && account.renewal
        ? Math.min(requestStartedAt, account.renewal.startedAt) : requestStartedAt;
      const timing = entitlementTiming(data, startedAt);
      account.accessTiming = timing;
      account.status = data;
      publish(signal, {
        subStatus: data,
        accessTiming: timing,
        confirmedAccess: Boolean(timing && !entitlementExpired(timing, performance.now())),
      });
      return data;
    } catch (err) {
      if (signal.aborted || requestId !== account.statusRequest) return null;
      if (verify) {
        account.status = null;
        account.accessTiming = null;
        publish(signal, { confirmedAccess: false, accessTiming: null });
      }
      console.error(errorMessage, err);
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
      silent, verify: true, errorMessage: "Failed to fetch subscription status:",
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

  useEffect(() => {
    fetchOfferings();
    fetchStatus();
  }, [fetchOfferings, fetchStatus]);

  // A trial already has a periodic timer. Expired accounts without access do not.
  useEffect(() => {
    const check = account.renewal;
    if (!check || accessTiming || subStatus?.status !== "subscription_expired" ||
        check.expiry !== subStatus.subscription_expires_at || check.attempts >= MAX_RENEWAL_CHECKS) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") fetchStatus({ silent: true });
    }, Math.max(250, Math.ceil(check.next - performance.now()) + 250));
    return () => clearTimeout(timer);
  }, [account, subStatus, accessTiming, fetchStatus]);

  // Keep the expiry timer separate so a slow periodic refresh cannot extend the lease.
  useEffect(() => {
    const signal = account.signal;
    if (!accessTiming || !signal || signal.aborted) return;
    let expiryTimer;
    let periodicTimer;
    const valid = () => !signal.aborted && account.accessTiming === accessTiming;
    const recheckWhenVisible = () => {
      if (valid() && document.visibilityState === "visible") fetchStatus({ silent: true });
    };
    const planExpiry = () => {
      if (!valid()) return;
      const remaining = accessTiming.deadline - performance.now();
      if (remaining > 0) {
        expiryTimer = setTimeout(planExpiry, Math.min(24 * 60 * 60 * 1000, Math.ceil(remaining)));
      } else {
        publish(signal, { confirmedAccess: false });
        expiryTimer = setTimeout(recheckWhenVisible, 250);
      }
    };
    if (accessTiming.deadline != null) planExpiry();
    if (accessTiming.deadline == null || accessTiming.checkAt < accessTiming.deadline) {
      periodicTimer = setTimeout(recheckWhenVisible, entitlementRecheckDelay(accessTiming, performance.now()));
    }
    return () => {
      clearTimeout(expiryTimer);
      clearTimeout(periodicTimer);
    };
  }, [accessTiming, account, fetchStatus, publish]);

  // Keep the focus check for wake from suspension and manual account changes.
  useEffect(() => {
    if (!appUserId) return;

    const handleActive = () => {
      const signal = account.signal;
      if (document.visibilityState !== "visible" || !signal || signal.aborted) return;
      const expired = entitlementExpired(account.accessTiming, performance.now());
      if (expired) publish(signal, { confirmedAccess: false });
      fetchStatus({ silent: true, minInterval: expired ? 0 : 15000 });
    };

    document.addEventListener("visibilitychange", handleActive);
    window.addEventListener("focus", handleActive);

    return () => {
      document.removeEventListener("visibilitychange", handleActive);
      window.removeEventListener("focus", handleActive);
    };
  }, [account, appUserId, fetchStatus, publish]);

  const showPaywall = Boolean(appUserId && subStatus && !subStatus.has_access);

  return {
    subStatus,
    offerings,
    loading,
    confirmedAccess: confirmedAccess && !entitlementExpired(accessTiming, performance.now()),
    showPaywall,
    fetchStatus,
    syncRevenueCat,
  };
}
