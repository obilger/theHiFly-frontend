import { CreditCard } from "lucide-react";
import { ProfileAction } from "@/components/auth/ProfileAction";
import { useTranslation } from "@/i18n/LanguageContext";

import { isNativeMobileApp } from "@/lib/nativeBridge";
import { useBillingPortal } from "@/hooks/useBillingPortal";

function WebBillingLink({ userId, menu }) {
  const { t } = useTranslation();
  const { open, state } = useBillingPortal(userId);
  return (
    <>
      <ProfileAction menu={menu} icon={CreditCard} data-testid="manage-subscription" onClick={open}
        disabled={state === "loading"} aria-busy={state === "loading"}>
        {t("subscription.manageSubscription")}
      </ProfileAction>
      {state === "unavailable" && <p role="status">{t("subscription.billingRevenueCat")}</p>}
    </>
  );
}

export function BillingManagement({ status, userId, menu = false }) {
  const { t } = useTranslation();
  if (status?.status !== "active" || status.is_admin || status.has_legacy_access) return null;
  const { billing_provider: provider } = status;
  const webPortal = provider === "revenuecat" && userId && !isNativeMobileApp();
  const menuClass = webPortal
    ? "text-[13px] [&_p]:px-3 [&_p]:py-1 [&_p]:text-muted-foreground"
    : "px-3 py-2 text-[13px] text-foreground";
  return (
    <div className={menu ? menuClass : "pt-1 border-t border-[#089981]/20 text-xs text-muted-foreground"} data-testid="billing-management">
      {provider === "apple" ? (
        <a href="https://apps.apple.com/account/subscriptions" className="underline">
          {t("subscription.billingApple")}
        </a>
      ) : provider === "google" ? (
        <a href="https://play.google.com/store/account/subscriptions" className="underline">{t("subscription.billingGoogle")}</a>
      ) : webPortal ? (
        <div className={menu ? undefined : "flex flex-col items-start gap-2 pt-2"}>
          {status.cancel_at_period_end === true && <p role="status" className="text-sm">{t("subscription.renewalStopped")}</p>}
          <WebBillingLink menu={menu} key={userId} userId={userId} />
        </div>
      ) : (
        t(provider === "stripe" ? "subscription.billingStripe" :
          provider === "revenuecat" ? "subscription.billingRevenueCat" : "subscription.billingUnknown")
      )}
    </div>
  );
}
