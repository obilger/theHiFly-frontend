import { BarChart2, ChevronDown, Layers } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";
import { STANDARD_INDICATORS, WORKSPACE_PRESETS } from "@/lib/workspacePresets";

function benefitCard(featured) {
  return featured
    ? "group rounded-2xl bg-[#1e222d] border border-[#2a2e39] hover:border-[#434651] transition-all p-6 text-sm"
    : "rounded-lg border border-current/20 p-3";
}

function BenefitSummary({ featured, icon: Icon, iconStyle, title, description }) {
  const { t } = useTranslation();
  return (
    <summary className={featured
      ? "cursor-pointer list-none [&::-webkit-details-marker]:hidden space-y-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      : "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"}>
      {featured && (
        <span className={`w-12 h-12 rounded-xl flex items-center justify-center ${iconStyle}`}>
          <Icon size={24} aria-hidden="true" />
        </span>
      )}
      <span className={featured ? "block text-lg font-bold text-white" : "font-semibold"}>{title}</span>
      {featured && (
        <>
          <span className="block text-[#b2b5be] leading-relaxed">{description}</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#00b0ff]">
            <span className="group-open:hidden">{t("workspacePresets.showMore")}</span>
            <span className="hidden group-open:inline">{t("workspacePresets.showLess")}</span>
            <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </span>
        </>
      )}
    </summary>
  );
}

export function WorkspaceTemplateBenefit({ featured = false }) {
  const { t } = useTranslation();
  return (
    <details className={benefitCard(featured)} data-testid="workspace-template-benefits">
      <BenefitSummary
        featured={featured}
        icon={Layers}
        iconStyle="bg-[#00b0ff]/10 text-[#00b0ff]"
        title={t("workspacePresets.templateTitle", { count: WORKSPACE_PRESETS.length })}
        description={t("workspacePresets.templateIntro")}
      />
      <ul className={`mt-3 space-y-2 ${featured ? "text-[#b2b5be]" : ""}`}>
        {WORKSPACE_PRESETS.map(({ id }) => <li key={id}><span className="font-semibold">{t(`workspacePresets.${id}`)}</span><p>{t(`workspacePresets.${id}Description`)}</p></li>)}
      </ul>
    </details>
  );
}

export function NativeIndicatorBenefit({ featured = false }) {
  const { t } = useTranslation();
  return (
    <details className={benefitCard(featured)} data-testid="native-indicator-benefits">
      <BenefitSummary
        featured={featured}
        icon={BarChart2}
        iconStyle="bg-[#089981]/10 text-[#089981]"
        title={t("workspacePresets.catalogTitle", { count: STANDARD_INDICATORS.length })}
        description={t("workspacePresets.catalogDescription")}
      />
      {!featured && <p className="mt-2">{t("workspacePresets.catalogDescription")}</p>}
      <ul className={`mt-3 grid gap-1 ${featured ? "text-[#b2b5be] sm:grid-cols-2" : ""}`}>
        {STANDARD_INDICATORS.map(([id, name]) => <li key={id}>{name}</li>)}
      </ul>
    </details>
  );
}

export function NativeIndicatorBenefits({ featured = false }) {
  return (
    <div className={`grid items-start text-sm ${featured ? "gap-6 md:grid-cols-2" : "gap-3 sm:grid-cols-2"}`}>
      <WorkspaceTemplateBenefit featured={featured} />
      <NativeIndicatorBenefit featured={featured} />
    </div>
  );
}
