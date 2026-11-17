import React from "react";
import PublicLayout from "@/components/public/PublicLayout";
import { useTranslation } from "@/i18n/LanguageContext";
import SecureEmailContact from "@/components/public/SecureEmailContact";

export default function LegalPage() {
  const { t } = useTranslation();

  return (
    <PublicLayout>
      <div id="legal" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-[#2a2e39] pb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {t("landing.legalHeader")}
          </h1>
          <p className="text-xs text-[#787b86] mt-2">{t("landing.legalLastUpdated")}</p>
        </div>

        <div className="space-y-6 text-sm text-[#b2b5be] leading-relaxed">
          <p>{t("landing.legalIntro")}</p>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.legalSec1Title")}</h2>
          <div className="p-4 bg-[#1e222d] border border-[#2a2e39] rounded-xl space-y-2 text-xs sm:text-sm">
            <div>
              <strong className="text-white">{t("landing.legalSec1Name")}</strong>
            </div>
            <div>{t("landing.legalSec1Address")}</div>
            <div className="text-[#9aa0a6] font-mono">{t("landing.legalSec1Siren")}</div>
          </div>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.legalSec2Title")}</h2>
          <p>
            <strong className="text-white">{t("landing.legalSec2Desc")}</strong>
          </p>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.legalSec3Title")}</h2>
          <p>{t("landing.legalSec3Desc")}</p>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.legalSec4Title")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span>{t("landing.legalSec4Desc")}</span>
            <SecureEmailContact subject="Legal Inquiries - theHiFly" />
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
