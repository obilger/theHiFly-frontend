import React, { useLayoutEffect, useRef, useState } from "react";
import { Lock, Check, Sparkles, RefreshCw, ShieldCheck, AlertTriangle, Zap, X } from "lucide-react";
import { Purchases, PurchasesError } from "@revenuecat/purchases-js";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/i18n/LanguageContext";
import { isNativeMobileApp, purchaseNativePackage, restoreNativePurchases } from "@/lib/nativeBridge";

const nativeErrorKeys = {
  missing_key: "nativeStoreConfiguration",
  invalid_key: "nativeStoreConfiguration",
  unsupported_runtime: "nativeStoreUnsupported",
  sdk_failure: "nativeStoreStartFailed",
  identity_failure: "nativeStoreIdentity",
  package_unavailable: "nativePlanUnavailable",
};

const syncDelays = [500, 1500, 2000, 2500, 3000];

function waitForRetry(delay, signal) {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, delay);
    signal.addEventListener("abort", finish, { once: true });
  });
}

export default function PaywallModal(props) {
  const { user, logout } = useAuth();
  const userId = user?.user_id ?? null;
  return <AccountPaywall key={userId ?? ""} {...props} userId={userId} logout={logout} />;
}

function AccountPaywall({ userId, logout, open, subStatus, offerings, onSync, onClose }) {
  const { t } = useTranslation();
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [purchasing, setPurchasing] = useState(false);
  const [message, setMessage] = useState("");

  const signalRef = useRef(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    signalRef.current = controller.signal;
    return () => controller.abort();
  }, []);

  if (!open) return null;

  const native = isNativeMobileApp();
  const nativeError = (code, defaultKey) => {
    const key = Object.hasOwn(nativeErrorKeys, code) ? nativeErrorKeys[code] : defaultKey;
    return t(`subscription.${key}`);
  };
  const hasOfferings = Boolean(offerings?.current?.packages?.length);

  // Find monthly & annual packages to compute dynamic savings
  const allPkgs = offerings?.current?.packages || [];
  const isPlan = (pkg, plan, pattern) =>
    pkg.plan_type === plan || (!native && pattern.test(pkg.identifier || ""));
  const monthlyPkg = allPkgs.find((pkg) => isPlan(pkg, "monthly", /month/i));
  const annualPkg = allPkgs.find((pkg) => isPlan(pkg, "annual", /annual|year/i));

  let dynamicSavingsText = null;
  if (monthlyPkg?.price && annualPkg?.price && monthlyPkg.price > 0) {
    const annualMonthlyCost = annualPkg.price / 12;
    const savingsPercent = Math.round((1 - annualMonthlyCost / monthlyPkg.price) * 100);
    if (savingsPercent > 0) {
      dynamicSavingsText = `-${savingsPercent}% ${t("subscription.savings")}`;
    }
  }

  const packages = hasOfferings
    ? offerings.current.packages.map((pkg) => {
        const isAnnual = isPlan(pkg, "annual", /annual|year/i);
        return {
          ...pkg,
          title: isAnnual ? t("subscription.annual") : t("subscription.monthly"),
          period: isAnnual ? t("subscription.annualPeriod") : t("subscription.monthlyPeriod"),
          unit_price_string: isAnnual && pkg.price
            ? `${(pkg.price / 12).toFixed(2)} € ${t("subscription.perMonth")}`
            : (pkg.unit_price_string || pkg.price_string || pkg.period),
          savings: isAnnual ? dynamicSavingsText : null,
        };
      })
    : [];

  const hasSelectedNativePlan = allPkgs.some((pkg) => pkg.plan_type === selectedPlan);

  const handleSubscribe = async () => {
    const signal = signalRef.current;
    if (!userId || !signal || signal.aborted) return;
    setPurchasing(true);
    setMessage("");

    // 1. If running inside the native mobile app container (iOS / Android), delegate purchase to native RevenueCat SDK
    if (native) {
      try {
        const nativeRes = await purchaseNativePackage(selectedPlan, userId);
        if (signal.aborted || nativeRes?.userCancelled) return;
        if (!nativeRes?.success) {
          if (nativeRes?.errorCode) console.warn("[NativeSubscriptions]", nativeRes.errorCode);
          setMessage(nativeError(nativeRes?.errorCode, "purchaseFailed"));
          return;
        }

        setMessage(t("subscription.paymentSuccessActivating"));
        for (const delay of syncDelays) {
          await waitForRetry(delay, signal);
          if (signal.aborted) return;
          const syncRes = onSync ? await onSync() : null;
          if (signal.aborted) return;
          if (syncRes?.has_access && syncRes.status === "active") {
            toast.success(t("subscription.subscriptionActivated"));
            if (onClose) onClose();
            return;
          }
        }
        setMessage(t("subscription.noActiveSubscription"));
      } catch {
        if (!signal.aborted) setMessage(t("subscription.purchaseFailed"));
      } finally {
        if (!signal.aborted) setPurchasing(false);
      }
      return;
    }

    // 2. Standard Web checkout via RevenueCat Billing / Stripe
    try {
      if (Purchases.isConfigured()) {
        const instance = Purchases.getSharedInstance();
        const rcOfferings = await instance.getOfferings();
        if (signal.aborted) return;
        if (instance.getAppUserId() !== userId) {
          setMessage(t("subscription.purchaseFailed"));
          return;
        }
        const availablePkgs = rcOfferings?.current?.availablePackages || [];

        if (availablePkgs.length > 0) {
          const matchedPkg = availablePkgs.find((p) => {
            const id = (p.identifier || "").toLowerCase();
            return selectedPlan === "annual" ? (id.includes("annual") || id.includes("year")) : (id.includes("monthly") || id.includes("month"));
          }) || availablePkgs[0];

          try {
            try {
              sessionStorage.setItem("pending_stripe_checkout", userId);
              localStorage.setItem("pending_stripe_checkout", userId);
            } catch (e) {}

            const purchaseResult = await instance.purchasePackage(matchedPkg);
            if (signal.aborted) return;
            setMessage(t("subscription.paymentSuccessActivating"));

            const customerInfo = purchaseResult?.customerInfo;
            const activeEntitlements = Object.keys(customerInfo?.entitlements?.active || {});
            const clientAppUserId = customerInfo?.originalAppUserId || (instance.getAppUserId ? instance.getAppUserId() : null);

            const syncPayload = {
              app_user_id: clientAppUserId,
              entitlements: activeEntitlements.length > 0 ? activeEntitlements : null,
            };

            // Polling retry mechanism to allow RevenueCat/Stripe backend propagation
            let activated = false;

            for (const delay of syncDelays) {
              await waitForRetry(delay, signal);
              if (signal.aborted) return;
              const syncRes = onSync ? await onSync(syncPayload) : null;
              if (signal.aborted) return;
              if (syncRes && syncRes.has_access) {
                activated = true;
                break;
              }
            }

            if (activated || activeEntitlements.length > 0) {
              for (const storage of [sessionStorage, localStorage]) {
                if (storage.getItem("pending_stripe_checkout") === userId) {
                  storage.removeItem("pending_stripe_checkout");
                }
              }
              toast.success(t("subscription.subscriptionActivated"));
              if (onClose) onClose();
            } else {
              setMessage(t("subscription.noActiveSubscription"));
            }
          } catch (purchaseErr) {
            if (signal.aborted) return;
            if (purchaseErr instanceof PurchasesError && purchaseErr.errorCode === "PURCHASE_CANCELLED") {
              console.log("User cancelled purchase flow.");
            } else {
              console.error("RevenueCat purchase error:", purchaseErr);
              setMessage(purchaseErr?.message || t("subscription.purchaseFailed"));
            }
          }
          return;
        }
      }

      setMessage(t("subscription.webCheckoutUnavailable"));
    } catch (err) {
      if (signal.aborted) return;
      console.error("Subscription error:", err);
      setMessage(err?.message || t("subscription.purchaseFailed"));
    } finally {
      if (!signal.aborted) setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    const signal = signalRef.current;
    if (!userId || !signal || signal.aborted) return;
    setPurchasing(true);
    setMessage(t("subscription.restoring"));

    // In native mobile app, restore purchases using native RevenueCat SDK first
    if (native) {
      try {
        const nativeRes = await restoreNativePurchases(userId);
        if (signal.aborted) return;
        if (nativeRes?.userCancelled) {
          setMessage("");
          return;
        }
        if (!nativeRes?.success) {
          if (nativeRes?.errorCode) console.warn("[NativeSubscriptions]", nativeRes.errorCode);
          setMessage(nativeError(nativeRes?.errorCode, "restoreFailed"));
          return;
        }

        const res = onSync ? await onSync() : null;
        if (signal.aborted) return;
        if (res?.has_access && res.status === "active") {
          setMessage(t("subscription.restoreSuccess"));
          toast.success(t("subscription.restoreSuccess"));
        } else {
          setMessage(t("subscription.restoreFailed"));
        }
      } catch {
        if (!signal.aborted) setMessage(t("subscription.restoreFailed"));
      } finally {
        if (!signal.aborted) setPurchasing(false);
      }
      return;
    }

    try {
      const res = onSync ? await onSync() : null;
      if (signal.aborted) return;
      if (res && res.has_access) {
        setMessage(t("subscription.restoreSuccess"));
      } else {
        setMessage(t("subscription.restoreFailed"));
      }
    } catch (err) {
      if (signal.aborted) return;
      console.error("Restore error:", err);
      setMessage(t("subscription.revenueCatError"));
    } finally {
      if (!signal.aborted) setPurchasing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      if (onClose) onClose();
      window.location.href = "/";
    } catch (e) {
      console.error("Logout error:", e);
      window.location.href = "/";
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto my-auto">
      <div className="bg-[#1e222d] border border-[#2a2e39] text-[#d1d4dc] rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 relative my-auto">

        {/* Close button: only displayed if user currently has active access (e.g. trial active) */}
        {subStatus?.has_access && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 text-[#787b86] hover:text-white p-1 rounded-lg hover:bg-[#2a2e39] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Header Icon */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#2962ff] to-[#00b0ff] flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Lock className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            {subStatus?.status === "subscription_expired"
              ? t("subscription.subscriptionExpiredTitle")
              : (subStatus?.is_trial || subStatus?.status === "trialing")
              ? t("subscription.buySubscriptionTitle")
              : t("subscription.trialExpiredTitle")}
          </h2>
          <p className="text-sm text-[#787b86] max-w-md">
            {subStatus?.status === "subscription_expired"
              ? t("subscription.subscriptionExpiredDesc")
              : (subStatus?.is_trial || subStatus?.status === "trialing")
              ? t("subscription.buySubscriptionDesc")
              : t("subscription.trialExpiredDesc")}
          </p>
        </div>

        {/* Feature List */}
        <div className="bg-[#131722] border border-[#2a2e39] rounded-xl p-4 space-y-2.5 text-sm">
          <div className="flex items-center gap-2.5 text-white font-medium mb-1.5">
            <Sparkles className="w-4 h-4 text-[#2962ff]" />
            <span>{t("subscription.benefitsTitle")}</span>
          </div>

          {/* Highlighted Unlimited Everything Box */}
          <div className="bg-[#2962ff]/10 border border-[#2962ff]/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-white">
            <Zap className="w-4 h-4 text-[#2962ff] shrink-0 mt-0.5" />
            <span className="leading-snug">{t("subscription.benefit1")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            {["benefit2", "benefit3", "benefit4", "benefit5"].map((bKey, idx) => {
              const isLast = idx === 3;
              return (
                <div key={bKey} className="flex items-start gap-2 text-xs text-[#b2b5be]">
                  {isLast ? (
                    <ShieldCheck className="w-4 h-4 text-[#2962ff] shrink-0 mt-0.5" />
                  ) : (
                    <Check className="w-4 h-4 text-[#089981] shrink-0 mt-0.5" />
                  )}
                  <span>{t(`subscription.${bKey}`)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic Plan Cards or RevenueCat Error Banner */}
        {hasOfferings ? (
          <div className="grid grid-cols-2 gap-3">
            {packages.map((pkg) => {
              const isSelected = native ? selectedPlan === pkg.plan_type
                : selectedPlan === pkg.plan_type || selectedPlan === pkg.identifier;
              return (
                <button
                  key={pkg.identifier}
                  type="button"
                  onClick={() => setSelectedPlan(pkg.plan_type || pkg.identifier)}
                  className={`p-4 rounded-xl border text-left relative transition-all ${
                    isSelected
                      ? "border-[#2962ff] bg-[#2962ff]/10 text-white"
                      : "border-[#2a2e39] bg-[#131722] text-[#b2b5be] hover:border-[#434651]"
                  }`}
                >
                  {pkg.savings && (
                    <span className="absolute -top-2.5 right-3 bg-[#089981] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {pkg.savings}
                    </span>
                  )}
                  <div className="text-xs font-semibold text-[#787b86]">{pkg.title}</div>
                  <div className="text-xl font-bold text-white mt-1">{pkg.price_string || (pkg.price ? `${pkg.price} €` : "")}</div>
                  <div className="text-[11px] text-[#787b86] mt-0.5">{pkg.unit_price_string || pkg.period}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-[#f23645]/10 border border-[#f23645]/30 rounded-xl p-4 flex flex-col gap-1 text-xs text-[#f23645]">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{native ? nativeError(offerings?.nativeErrorCode, "offeringsUnavailable") : t("subscription.offeringsUnavailable")}</span>
            </div>
            {offerings?.error && (
              <div className="text-[11px] text-[#b2b5be] pl-6 font-mono break-all mt-1">
                {offerings.error}
              </div>
            )}
          </div>
        )}

        {/* Reassurance Guarantees */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs text-[#9aa0a6] pt-1">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#089981] shrink-0" />
            <span>{t("subscription.moneyBackGuarantee")}</span>
          </div>
          <span className="hidden sm:inline text-[#434651]">•</span>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2962ff] shrink-0" />
            <span>{t("subscription.autoRenewNotice")}</span>
          </div>
        </div>

        {message && <div className="text-center text-xs text-[#2962ff] bg-[#2962ff]/10 p-2.5 rounded-lg">{message}</div>}

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={handleSubscribe}
            disabled={!userId || purchasing || !hasOfferings || (native && !hasSelectedNativePlan)}
            className="w-full py-3.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold rounded-xl transition-colors shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
          >
            {purchasing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{t("subscription.processing")}</span>
              </>
            ) : (
              <span>{t("subscription.subscribeNow")}</span>
            )}
          </button>

          <div className="flex items-center justify-between text-xs text-[#787b86] pt-1">
            <button
              type="button"
              onClick={handleRestore}
              disabled={!userId || purchasing}
              className="hover:text-white transition-colors underline underline-offset-2"
            >
              {t("subscription.restorePurchases")}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="hover:text-[#f23645] transition-colors"
            >
              {t("subscription.logOut")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
