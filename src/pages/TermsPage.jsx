import React from "react";
import PublicLayout from "@/components/public/PublicLayout";
import { useTranslation } from "@/i18n/LanguageContext";
import SecureEmailContact from "@/components/public/SecureEmailContact";

export default function TermsPage() {
  const { t } = useTranslation();

  return (
    <PublicLayout>
      <div id="terms" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="border-b border-[#2a2e39] pb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {t("landing.termsHeader")}
          </h1>
          <p className="text-xs text-[#787b86] mt-2">{t("landing.termsLastUpdated")}</p>
        </div>

        <div className="space-y-6 text-sm text-[#b2b5be] leading-relaxed">
          <p>
            {t("landing.termsIntro")}
          </p>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.termsSec1Title")}</h2>
          <div className="p-4 bg-[#f23645]/10 border border-[#f23645]/30 rounded-xl text-[#f23645] text-xs leading-normal space-y-2">
            <div>
              <strong>{t("landing.termsSec1Critical")}</strong> {t("landing.termsSec1Notice1")}
            </div>
            <div>
              {t("landing.termsSec1Notice2")}
            </div>
          </div>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.termsSec2Title")}</h2>
          <p>
            {t("landing.termsSec2Desc")}
          </p>

          <section aria-labelledby="apple-license">
            <h3 id="apple-license" className="text-base font-bold text-white pt-2 mb-2">
              {t("landing.termsAppleLicenseTitle")}
            </h3>
            <p className="mb-2">{t("landing.termsAppleLicenseDesc")}</p>
            <a
              href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#d1d4dc] underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("landing.termsAppleLicenseLink")}
            </a>
          </section>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.termsSec3Title")}</h2>
          <p>
            {t("landing.termsSec3Desc")}
          </p>

          <h2 className="text-lg font-bold text-white pt-2">{t("landing.termsSec4Title")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span>{t("landing.termsSec4Desc", { email: "" }).replace(/\s*\{\s*email\s*\}\s*|\s*:\s*$/, "")}:</span>
            <SecureEmailContact subject="Legal Inquiries - theHiFly" />
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
