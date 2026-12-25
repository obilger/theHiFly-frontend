import { NativeIndicatorBenefits } from "@/components/subscription/NativeIndicatorBenefits";
import React, { useLayoutEffect, useRef, useState } from "react";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Lock, Check, Sparkles, RefreshCw, ShieldCheck, AlertTriangle, Loader2, Zap, X } from "lucide-react";
import { ErrorCode, Purchases, PurchasesError } from "@revenuecat/purchases-js";
import { toast } from "sonner";
import { checkoutMessage, clearPendingCheckout, verificationMessage, verifiedSubscription } from "@/hooks/subscriptionVerification";
import { useAuth } from "@/hooks/useAuth";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { useTranslation } from "@/i18n/LanguageContext";
import { isNativeMobileApp, openExternalUrl, purchaseNativePackage, restoreNativePurchases } from "@/lib/nativeBridge";

const nativeErrorKeys = {
  ownership_conflict: "ownershipConflict",
  missing_key: "nativeStoreConfiguration",
  invalid_key: "nativeStoreConfiguration",
  unsupported_runtime: "nativeStoreUnsupported",
  sdk_failure: "nativeStoreStartFailed",
  identity_failure: "nativeStoreIdentity",
  package_unavailable: "nativePlanUnavailable",
};

const syncDelays = [500, 1500, 2000, 2500, 3000];
const paywallResources = [
  ["nav.terms", "https://thehifly.com/terms/"],
  ["nav.privacy", "https://thehifly.com/privacy/"],
];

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
  const { user, logout, config } = useAuth();
  const userId = user?.user_id ?? null;
  const mobilePineEnabled = Boolean(config?.mobile_pinescript_enabled || user?.allow_mobile_pinescript);
  return <AccountPaywall key={userId ?? ""} {...props} userId={userId} logout={logout} mobilePineEnabled={mobilePineEnabled} />;
}

function AccountPaywall({ userId, logout, open, subStatus, offerings, onSync, onClose, allowGuestDismiss = false, mobilePineEnabled }) {
  const { t, lang } = useTranslation();
  const previousFocus = useRef(null);
  const titleRef = useRef(null);
  const { isMobile } = useMobileLayout();
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [message, setMessage] = useState("");

  const signalRef = useRef(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    signalRef.current = controller.signal;
    return () => controller.abort();
  }, []);

  if (!open && isNativeMobileApp()) return null;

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

  const confirmSubscription = async (signal) => {
    setMessage(t("subscription.verificationPending"));
    let result;
    for (const delay of syncDelays) {
      await waitForRetry(delay, signal);
      if (signal.aborted) return;
      result = await onSync?.();
      if (signal.aborted) return;
      if (verifiedSubscription(result)) {
        toast.success(t("subscription.alreadyActive"));
        onClose?.();
        return;
      }
    }
    setMessage(t("subscription." + checkoutMessage(result)));
  };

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

        await confirmSubscription(signal);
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

            setCheckoutOpen(true);
            try {
              await instance.purchasePackage(matchedPkg);
            } finally {
              if (!signal.aborted) setCheckoutOpen(false);
            }
            if (signal.aborted) return;
            await confirmSubscription(signal);
            if (!signal.aborted) clearPendingCheckout(userId);
          } catch (purchaseErr) {
            if (signal.aborted) return;
            clearPendingCheckout(userId);
            if (purchaseErr instanceof PurchasesError && purchaseErr.errorCode === ErrorCode.UserCancelledError) {
              setMessage("");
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

    try {
      if (native) {
        const response = await restoreNativePurchases(userId);
        if (signal.aborted) return;
        if (response?.userCancelled) {
          setMessage("");
          return;
        }
        if (!response?.success) {
          setMessage(nativeError(response?.errorCode, "verificationUnavailable"));
          return;
        }
      }
      const result = await onSync?.();
      if (signal.aborted) return;
      const label = t("subscription." + verificationMessage(result));
      setMessage(label);
      if (verifiedSubscription(result)) toast.success(label);
    } catch {
      if (!signal.aborted) setMessage(t("subscription.verificationUnavailable"));
    } finally {
      if (!signal.aborted) setPurchasing(false);
    }
  };

  const handleLogout = async () => {
    // A hard reload would hide the auth provider's warning after an unconfirmed logout.
    const confirmed = await logout();
    if (onClose) onClose();
    if (confirmed) window.location.href = "/";
  };

  // A successful purchase closes directly. Only a user dismissal can sign out.
  const dismiss = async () => {
    if (purchasing) return;
    if (userId && !subStatus?.has_access && /^(subscription|trial)_expired$/.test(subStatus?.status)) {
      await logout();
    }
    onClose?.();
  };

  const canDismiss = Boolean((subStatus?.has_access || allowGuestDismiss) && onClose);
  const Layout = native ? "div" : DialogPrimitive.Content;
  const Title = native ? "h2" : DialogTitle;
  const layout = (
    <Layout
      {...(!native && {
        "aria-describedby": undefined,
        onPointerDownOutside: (event) => event.preventDefault(),
        onInteractOutside: (event) => event.preventDefault(),
        onEscapeKeyDown: (event) => {
          if (!canDismiss || purchasing) event.preventDefault();
        },
        onOpenAutoFocus: (event) => {
          previousFocus.current = document.activeElement;
          event.preventDefault();
          titleRef.current?.focus({ preventScroll: true });
        },
        onCloseAutoFocus: (event) => {
          event.preventDefault();
          if (previousFocus.current?.isConnected) previousFocus.current.focus();
        },
      })}
      className={`fixed inset-0 z-[9999] flex justify-center overflow-y-auto ${native ? "bg-black/80 backdrop-blur-md" : "web-paywall focus:outline-none"} ${isMobile ? "items-start p-2" : "items-center p-4"}`}
      style={isMobile ? {
        paddingTop: "max(0.5rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(0.5rem, env(safe-area-inset-bottom, 0px))",
      } : undefined}
    >
      <div
        className={`bg-[var(--paywall-surface,#1e222d)] border border-[color:var(--paywall-line,#2a2e39)] text-[color:var(--paywall-secondary,#d1d4dc)] rounded-2xl max-w-xl w-full shadow-2xl relative my-auto ${isMobile ? "p-3 space-y-3 overflow-y-auto overscroll-contain" : "p-6 space-y-5"}`}
        style={isMobile ? {
          maxHeight: "calc(100dvh - max(0.5rem, env(safe-area-inset-top, 0px)) - max(0.5rem, env(safe-area-inset-bottom, 0px)))",
        } : undefined}
        inert={checkoutOpen}
        data-testid="paywall-panel"
      >

        {/* Close button: expired accounts sign out when dismissed */}
        {!isMobile && canDismiss && (
          <button
            type="button"
            disabled={purchasing}
            onClick={dismiss}
            aria-label={native ? "Close" : t("frontendAudit.close")}
            className="absolute top-4 right-4 text-[color:var(--paywall-quiet,#787b86)] hover:text-[color:var(--paywall-strong,#fff)] p-1 rounded-lg hover:bg-[var(--paywall-line,#2a2e39)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Header Icon */}
        <div className={`flex flex-col items-center text-center ${isMobile ? "space-y-2" : "space-y-3"}`}>
          <div className={`${isMobile ? "w-11 h-11" : "w-16 h-16"} rounded-2xl bg-gradient-to-tr from-[#2962ff] to-[#00b0ff] flex items-center justify-center shadow-lg shadow-blue-500/20`}>
            <Lock className={`${isMobile ? "w-6 h-6" : "w-8 h-8"} text-white`} />
          </div>
          <Title ref={titleRef} tabIndex={native ? undefined : -1} className={`${isMobile ? "text-xl" : "text-2xl"} font-bold text-[color:var(--paywall-strong,#fff)] tracking-tight`}>
            {subStatus?.status === "subscription_expired"
              ? t("subscription.subscriptionExpiredTitle")
              : (subStatus?.is_trial || subStatus?.status === "trialing")
              ? t("subscription.buySubscriptionTitle")
              : t("subscription.trialExpiredTitle")}
          </Title>
          <p className="text-sm text-[color:var(--paywall-quiet,#787b86)] max-w-md">
            {subStatus?.status === "subscription_expired"
              ? t("subscription.subscriptionExpiredDesc")
              : (subStatus?.is_trial || subStatus?.status === "trialing")
              ? t("subscription.buySubscriptionDesc")
              : t("subscription.trialExpiredDesc")}
          </p>
        </div>

        {/* Feature List */}
        <div className={`bg-[var(--paywall-inset,#131722)] border border-[color:var(--paywall-line,#2a2e39)] rounded-xl text-sm ${isMobile ? "p-2 space-y-1.5" : "p-4 space-y-2.5"}`}>
          <div className="flex items-center gap-2.5 text-[color:var(--paywall-strong,#fff)] font-medium mb-1.5">
            <Sparkles className="w-4 h-4 text-[#2962ff]" />
            <span>{t("subscription.benefitsTitle")}</span>
          </div>

          {/* Primary account benefit */}
          <div className={`bg-[#2962ff]/10 border border-[#2962ff]/30 rounded-xl flex items-start gap-2.5 text-xs text-[color:var(--paywall-strong,#fff)] ${isMobile ? "p-2" : "p-3"}`}>
            <Zap className="w-4 h-4 text-[#2962ff] shrink-0 mt-0.5" />
            <span className="leading-snug">{t("subscription.benefitsCallout")}</span>
          </div>

          <ul data-testid="subscription-benefits-list" className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            {["workspaceBenefit", "watchlistBenefit", "benefit2", ...(!native && (!isMobile || mobilePineEnabled) ? ["benefit3"] : []), "benefit4"].map((key) => (
              <li key={key} className="flex items-start gap-2 text-xs text-[color:var(--paywall-secondary,#b2b5be)]">
                <Check className="w-4 h-4 text-[#089981] shrink-0 mt-0.5" />
                <span>{t(`subscription.${key}`)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-[color:var(--paywall-secondary,#b2b5be)]"><NativeIndicatorBenefits /></div>

        {/* Show a loading state until the offerings request completes. */}
        {offerings == null && (!native || userId) ? (
          <div role="status" className="p-4 flex items-center justify-center gap-2 text-sm text-[color:var(--paywall-secondary,#d1d4dc)]">
            <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
            {t("subscription.loadingOfferings")}
          </div>
        ) : hasOfferings ? (
          <div className="grid grid-cols-2 gap-3">
            {packages.map((pkg) => {
              const isSelected = native ? selectedPlan === pkg.plan_type
                : selectedPlan === pkg.plan_type || selectedPlan === pkg.identifier;
              return (
                <button
                  key={pkg.identifier}
                  type="button"
                  onClick={() => setSelectedPlan(pkg.plan_type || pkg.identifier)}
                  aria-pressed={native ? undefined : isSelected}
                  className={`${isMobile ? "p-2" : "p-4"} rounded-xl border text-left relative transition-all ${
                    isSelected
                      ? "border-[#2962ff] bg-[#2962ff]/10 text-[color:var(--paywall-strong,#fff)]"
                      : "border-[color:var(--paywall-line,#2a2e39)] bg-[var(--paywall-inset,#131722)] text-[color:var(--paywall-secondary,#b2b5be)] hover:border-[color:var(--paywall-line-hover,#434651)]"
                  }`}
                >
                  {pkg.savings && (
                    <span className="absolute -top-2.5 right-3 bg-[#089981] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {pkg.savings}
                    </span>
                  )}
                  <div className="text-xs font-semibold text-[color:var(--paywall-quiet,#787b86)]">{pkg.title}</div>
                  <div className={`${isMobile ? "text-lg" : "text-xl"} font-bold text-[color:var(--paywall-strong,#fff)] mt-1`}>{pkg.price_string || (pkg.price ? `${pkg.price} €` : "")}</div>
                  <div className="text-[11px] text-[color:var(--paywall-quiet,#787b86)] mt-0.5">{pkg.unit_price_string || pkg.period}</div>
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
          </div>
        )}

        {/* Reassurance Guarantees */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-xs text-[color:var(--paywall-quiet,#9aa0a6)] pt-1">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#089981] shrink-0" />
            <span>{t("subscription.moneyBackGuarantee")}</span>
          </div>
          <span className="hidden sm:inline text-[color:var(--paywall-line-hover,#434651)]">•</span>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2962ff] shrink-0" />
            <span>{t("subscription.autoRenewNotice")}</span>
          </div>
        </div>

        {message && <div role="status" className="text-center text-xs text-[#2962ff] bg-[#2962ff]/10 p-2.5 rounded-lg">{message}</div>}

        {/* Action Buttons */}
        <div className={isMobile ? "sticky bottom-0 z-10 -mx-3 px-3 pt-3 pb-2 space-y-2 bg-[var(--paywall-surface,#1e222d)] border-t border-[color:var(--paywall-line,#2a2e39)]" : "space-y-2.5 pt-2"}>
          <button
            type="button"
            onClick={handleSubscribe}
            disabled={!userId || purchasing || !hasOfferings || (native && !hasSelectedNativePlan)}
            className={`w-full ${isMobile ? "py-2.5" : "py-3.5"} bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold rounded-xl transition-colors shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50`}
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

          <div className="flex items-center justify-between text-xs text-[color:var(--paywall-quiet,#787b86)] pt-1">
            <button
              type="button"
              onClick={handleRestore}
              disabled={!userId || purchasing}
              className="hover:text-[color:var(--paywall-strong,#fff)] transition-colors underline underline-offset-2"
            >
              {t(native ? "subscription.restorePurchases" : "subscription.checkSubscription")}
            </button>
            {isMobile && allowGuestDismiss && !subStatus?.has_access && onClose && (
              <button type="button" disabled={purchasing} onClick={dismiss} className="hover:text-[color:var(--paywall-strong,#fff)] transition-colors">
                {t("subscription.cancel")}
              </button>
            )}
            {isMobile && subStatus?.has_access && onClose ? (
              <button
                type="button"
                onClick={dismiss}
                className="hover:text-[color:var(--paywall-strong,#fff)] transition-colors"
              >
                {t("subscription.cancel")}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="hover:text-[#f23645] transition-colors"
              >
                {t("subscription.logOut")}
              </button>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 pt-2 text-xs text-[color:var(--paywall-secondary,#b2b5be)]">
            {paywallResources.map(([label, url]) => {
              const href = `${url}?lang=${encodeURIComponent(lang)}`;
              return (
                <a
                  key={url}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-sm underline underline-offset-2 hover:text-[color:var(--paywall-strong,#fff)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  onClick={native ? (event) => {
                    event.preventDefault();
                    void openExternalUrl(event.currentTarget.href);
                  } : undefined}
                >
                  {t(label)}
                </a>
              );
            })}
          </div>
        </div>
      </div>
      {/* Keep fullscreen checkout within Radix's focus and pointer boundary.
          Passing htmlTarget explicitly would switch the SDK to embedded mode. */}
      {!native && <div id="rcb-ui-root" className="contents" />}
    </Layout>
  );
  if (native) return layout;

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!next && canDismiss && !purchasing) void dismiss();
    }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[9998] bg-black/80 backdrop-blur-md" />
        {layout}
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
