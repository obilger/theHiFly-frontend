import React from "react";
import PublicLayout from "@/components/public/PublicLayout";
import { useTranslation } from "@/i18n/LanguageContext";
import SecureEmailContact from "@/components/public/SecureEmailContact";

export default function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <PublicLayout>
      <div id="privacy" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-[#2a2e39] pb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {t("landing.privacyHeader")}
          </h1>
          <p className="text-xs text-[#787b86] mt-2">{t("landing.privacyLastUpdated")}</p>
        </div>

        <div className="space-y-6 text-sm text-[#b2b5be] leading-relaxed">
          <p>{t("landing.privacyIntro")}</p>

          {/* Responsable du traitement */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacyDataControllerTitle")}</h2>
          <div className="p-4 bg-[#1e222d] border border-[#2a2e39] rounded-xl text-xs sm:text-sm text-white">
            <p>{t("landing.privacyDataControllerDesc")}</p>
          </div>

          {/* Finalités des données */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacyPurposesTitle")}</h2>
          <p>{t("landing.privacyPurposesDesc")}</p>

          {/* Données collectées */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacySec1Title")}</h2>
          <p>{t("landing.privacySec1Intro")}</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong>{t("landing.privacySec1Account")}</strong> {t("landing.privacySec1AccountDesc")}</li>
            <li><strong>{t("landing.privacySec1Workspace")}</strong> {t("landing.privacySec1WorkspaceDesc")}</li>
            <li><strong>{t("landing.privacySec1Technical")}</strong> {t("landing.privacySec1TechnicalDesc")}</li>
          </ul>

          {/* Durée de conservation */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacyRetentionTitle")}</h2>
          <p>{t("landing.privacyRetentionDesc")}</p>

          {/* Utilisation & Non-vente */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacySec2Title")}</h2>
          <p>{t("landing.privacySec2Desc")}</p>

          {/* Cookies & traceurs */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacySec3Title")}</h2>
          <p>{t("landing.privacySec3Desc")}</p>

          {/* Droits des utilisateurs */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacyRightsTitle")}</h2>
          <p>{t("landing.privacyRightsDesc")}</p>

          {/* Contact pour exercer ses droits */}
          <h2 className="text-lg font-bold text-white pt-2">{t("landing.privacyContactTitle")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span>{t("landing.privacyContactDesc")}</span>
            <SecureEmailContact type="dpo" subject="GDPR Privacy Inquiry - theHiFly" />
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
