import { BACKEND_URL } from "@/lib/backendUrl";
import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { Purchases } from "@revenuecat/purchases-js";
import { useAuth } from "./useAuth";
import { isNativeMobileApp, getNativeOfferings } from "@/lib/nativeBridge";

const API = `${BACKEND_URL}/api/subscription`;

export function useSubscription() {
  const { user } = useAuth();
  const [subStatus, setSubStatus] = useState(null);
  const [offerings, setOfferings] = useState(null);
  const [loading, setLoading] = useState(false);
  const purchasesConfigured = useRef(false);

  const offeringsLoadedRef = useRef(false);

  const fetchOfferings = useCallback(async () => {
    if (offeringsLoadedRef.current) return;
    try {
      // If running inside the native mobile app, attempt to fetch native offerings first
      if (isNativeMobileApp()) {
        try {
          const nativeData = await getNativeOfferings();
          if (nativeData?.success && nativeData?.offerings?.availablePackages?.length) {
            const avail = nativeData.offerings.availablePackages;
            const parsedPackages = avail.map((pkg) => {
              const pkgId = (pkg.identifier || "").toLowerCase();
              const isAnnual = pkgId.includes("annual") || pkgId.includes("year") || pkg.packageType === "ANNUAL";
              const product = pkg.product || {};
              const price = product.price || null;
              const priceStr = product.priceString || (price ? `${price} €` : "");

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

            setOfferings({
              current: {
                identifier: nativeData.offerings.identifier,
                packages: parsedPackages,
              },
            });
            offeringsLoadedRef.current = true;
            return;
          }
        } catch (nativeErr) {
          console.warn("Native offerings fetch fallback to web/backend:", nativeErr);
        }
      }

      // 1. Try fetching backend offerings endpoint first
      const { data } = await axios.get(`${API}/offerings`);

      // 2. If backend has public RevenueCat API key (rcb_...), initialize Purchases JS SDK on client
      const apiKey = data?.apiKey || process.env.REACT_APP_REVENUECAT_PUBLIC_KEY;
      const userId = user?.user_id || "anonymous_user";

      if (apiKey && apiKey.startsWith("rcb_")) {
        try {
          if (!purchasesConfigured.current) {
            Purchases.configure({ apiKey, appUserId: userId });
            purchasesConfigured.current = true;
          } else if (Purchases.isConfigured()) {
            const instance = Purchases.getSharedInstance();
            if (instance && instance.getAppUserId && instance.getAppUserId() !== userId) {
              await instance.changeUser(userId);
            }
          }

          const rcOfferings = await Purchases.getSharedInstance().getOfferings();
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

            setOfferings({
              current: {
                identifier: currentObj.identifier,
                packages: parsedPackages,
              },
            });
            offeringsLoadedRef.current = true;
            return;
          }
        } catch (sdkErr) {
          console.warn("Purchases JS SDK offerings fetch failed, fallback to API data:", sdkErr);
        }
      }

      setOfferings(data);
      offeringsLoadedRef.current = true;
    } catch (err) {
      console.error("Failed to fetch offerings:", err);
    }
  }, [user]);

  const lastFetchTimeRef = useRef(0);

  const subStatusRef = useRef(subStatus);
  subStatusRef.current = subStatus;

  const fetchStatus = useCallback(async (options = {}) => {
    const { silent = false, minInterval = 0 } = options;
    if (!user) {
      setSubStatus(null);
      return null;
    }
    const now = Date.now();
    if (minInterval > 0 && now - lastFetchTimeRef.current < minInterval) {
      return subStatusRef.current;
    }
    lastFetchTimeRef.current = now;
    if (!silent) setLoading(true);
    try {
      const { data } = await axios.get(`${API}/status`);
      setSubStatus(data);
      return data;
    } catch (err) {
      console.error("Failed to fetch subscription status:", err);
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  const syncRevenueCat = useCallback(async (syncPayload = null) => {
    if (!user) return null;
    setLoading(true);
    try {
      const payload = typeof syncPayload === "string"
        ? { app_user_id: syncPayload }
        : (syncPayload || {});
      const { data } = await axios.post(`${API}/sync`, payload);
      setSubStatus(data);
      return data;
    } catch (err) {
      console.error("Failed to sync RevenueCat:", err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const cancelSubscription = useCallback(async () => {
    if (!user) return null;
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/cancel`);
      setSubStatus(data);
      return data;
    } catch (err) {
      console.error("Failed to cancel subscription:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user]);

  const reactivateSubscription = useCallback(async () => {
    if (!user) return null;
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/reactivate`);
      setSubStatus(data);
      return data;
    } catch (err) {
      console.error("Failed to reactivate subscription:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchOfferings();
    if (user) {
      fetchStatus();
    } else {
      setSubStatus(null);
    }
  }, [user, fetchOfferings, fetchStatus]);

  // Automatic silent check when tab/window becomes visible or regains focus
  useEffect(() => {
    if (!user) return;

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
  }, [user, fetchStatus]);

  const showPaywall = Boolean(user && subStatus && !subStatus.has_access);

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
