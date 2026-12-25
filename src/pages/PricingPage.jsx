import { NativeIndicatorBenefits } from "@/components/subscription/NativeIndicatorBenefits";
import React, { useState } from "react";
import { Zap, Sparkles, Check, ShieldCheck, ArrowRight, Clock } from "lucide-react";
import PublicLayout from "@/components/public/PublicLayout";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { useTranslation } from "@/i18n/LanguageContext";

export default function PricingPage() {
  const { user, config } = useAuth();
  const { t } = useTranslation();
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [authOpen, setAuthOpen] = useState(false);

  const storedPricing = config?.showcase_pricing;
  const mPrice = storedPricing?.monthly_price ?? 1.99;
  const aPrice = storedPricing?.annual_price ?? 19.99;
  let dynamicSavingsText = null;

  if (mPrice && aPrice && mPrice > 0) {
    const annualMonthlyCost = aPrice / 12;
    const savingsPercent = Math.round((1 - annualMonthlyCost / mPrice) * 100);
    if (savingsPercent > 0) {
      dynamicSavingsText = t("landing.savingsBadge", { percent: savingsPercent });
    }
  }

  const monthlyPriceStr = `${mPrice.toFixed(2).replace('.', ',')} €`;
  const annualPriceStr = `${aPrice.toFixed(2).replace('.', ',')} €`;
  const annualMonthlyEquivalent = aPrice ? `${(aPrice / 12).toFixed(2).replace('.', ',')} €` : "1,67 €";

  const handleAction = () => {
    if (!user) {
      setAuthOpen(true);
    } else {
      window.open("/chart", "_blank", "noopener,noreferrer");
    }
  };

  return (
    <PublicLayout>
      <div id="pricing" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2962ff]/10 border border-[#2962ff]/30 text-xs font-semibold text-[#2962ff]">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>{t("landing.proBadge")}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            {t("landing.pricingTitle")}
          </h1>
          <p className="text-sm sm:text-base text-[#9aa0a6] leading-relaxed">
            {t("landing.pricingSubtitle")}
          </p>
          {config?.trial_days > 0 && (
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#089981]/15 border border-[#089981]/30 text-xs font-semibold text-[#089981] shadow-sm">
                <Clock className="w-3.5 h-3.5" />
                <span>{t("landing.pricingTrialDays", { days: config.trial_days })}</span>
              </div>
            </div>
          )}
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Monthly Plan */}
          <div
            onClick={() => setSelectedPlan("monthly")}
            className={`cursor-pointer rounded-2xl p-7 border transition-all flex flex-col justify-between ${
              selectedPlan === "monthly"
                ? "bg-[#1e222d] border-[#2962ff] shadow-xl shadow-blue-500/10 ring-1 ring-[#2962ff]"
                : "bg-[#181a20] border-[#2a2e39] hover:border-[#434651]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-bold text-white">
                  {t("landing.monthlyPlan")}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#2a2e39] text-[#9aa0a6] font-medium">
                  {t("landing.oneMonthDuration")}
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-extrabold text-white tracking-tight">{monthlyPriceStr}</span>
                <span className="text-sm text-[#787b86]">{t("landing.billedMonthly")}</span>
              </div>
              <p className="text-xs text-[#9aa0a6] mb-6">
                {t("landing.cancelAnytime")}
              </p>
            </div>

            <button
              type="button"
              onClick={handleAction}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all bg-[#2a2e39] hover:bg-[#363a45] text-white"
            >
              <span>{t("landing.getStarted")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Annual Plan */}
          <div
            onClick={() => setSelectedPlan("annual")}
            className={`cursor-pointer rounded-2xl p-7 border relative transition-all flex flex-col justify-between ${
              selectedPlan === "annual"
                ? "bg-[#1e222d] border-[#2962ff] shadow-xl shadow-blue-500/10 ring-1 ring-[#2962ff]"
                : "bg-[#181a20] border-[#2a2e39] hover:border-[#434651]"
            }`}
          >
            {/* Savings Badge */}
            <div className="absolute -top-3 right-6 px-3 py-0.5 rounded-full bg-[#089981] text-white text-[11px] font-bold tracking-wide uppercase shadow-md shadow-emerald-900/30">
              {dynamicSavingsText || t("landing.savingsBadge", { percent: "16" })}
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-bold text-white">
                  {t("landing.annualPlan")}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#089981]/20 text-[#089981] font-semibold">
                  {t("landing.oneYearDuration")}
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-extrabold text-white tracking-tight">{annualMonthlyEquivalent}</span>
                <span className="text-sm text-[#787b86]">{t("landing.billedMonthly")}</span>
              </div>
              <div className="text-xs text-[#9aa0a6] mb-6">
                {t("landing.billedAnnuallyAt", { price: annualPriceStr })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleAction}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all bg-[#2962ff] hover:bg-[#1e53e5] text-white shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t("landing.getStarted")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Same subscription benefits as the paywall */}
        <div className="max-w-3xl mx-auto rounded-2xl bg-[#1e222d]/60 border border-[#2a2e39] p-8 space-y-6">
          <div className="flex items-center gap-2 text-white font-bold text-lg border-b border-[#2a2e39] pb-4">
            <Sparkles className="w-5 h-5 text-[#2962ff]" />
            <span>{t("subscription.benefitsTitle")}</span>
          </div>

          {/* Offer headline */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#2962ff]/15 via-[#00b0ff]/10 to-transparent border border-[#2962ff]/30 flex items-center gap-3.5 text-sm text-[#d1d4dc]">
            <Zap className="w-5 h-5 text-[#2962ff] shrink-0 fill-[#2962ff]/30" />
            <span className="leading-snug">
              <span className="font-bold text-white">{t("subscription.benefitsCallout")}</span>
            </span>
          </div>

          <ul data-testid="subscription-benefits-list" className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {["workspaceBenefit", "watchlistBenefit", "benefit2", "benefit3", "benefit4"].map(key => (
              <li key={key} className="flex items-center gap-3 text-sm text-[#b2b5be]">
                {key === "benefit4" ? (
                  <ShieldCheck className="w-4 h-4 text-[#089981] shrink-0" />
                ) : (
                  <Check className="w-4 h-4 text-[#089981] shrink-0" />
                )}
                <span>{t(`subscription.${key}`)}</span>
              </li>
            ))}
          </ul>

          <div className="text-[#b2b5be]"><NativeIndicatorBenefits /></div>

          {/* Guarantees */}
          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 border-t border-[#2a2e39] text-xs text-[#787b86]">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#089981]" />
              <span>{t("landing.moneyBackGuarantee")}</span>
            </div>
            <span className="text-[#363a45]">•</span>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#089981]" />
              <span>{t("landing.cancelAnytime")}</span>
            </div>
          </div>
        </div>
      </div>
      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        onSuccess={() => {
          window.open("/chart", "_blank", "noopener,noreferrer");
        }}
      />
    </PublicLayout>
  );
}
