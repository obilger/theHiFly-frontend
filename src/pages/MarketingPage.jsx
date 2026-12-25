import { NativeIndicatorBenefit, WorkspaceTemplateBenefit } from "@/components/subscription/NativeIndicatorBenefits";
import React from "react";
import { Link } from "react-router-dom";
import {
  BarChart2,
  Code2,
  Bell,
  Calendar,
  Globe,
  Sparkles,
  ArrowRight,
  ChevronRight,
  Smartphone,
  Github,
  ExternalLink,
} from "lucide-react";
import PublicLayout from "@/components/public/PublicLayout";
import { useTranslation } from "@/i18n/LanguageContext";

function FeatureCard({ icon: Icon, title, description, note, color, background, testId }) {
  return (
    <div
      data-testid={testId}
      className="p-6 rounded-2xl bg-[#1e222d] border border-[#2a2e39] hover:border-[#434651] transition-all space-y-3"
    >
      <div className={`w-12 h-12 rounded-xl ${background} ${color} flex items-center justify-center`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="text-sm text-[#9aa0a6] leading-relaxed">{description}</p>
      {note && <p className="text-sm text-[#9aa0a6] leading-relaxed">{note}</p>}
    </div>
  );
}

export default function MarketingPage() {
  const { t } = useTranslation();

  return (
    <PublicLayout>
      <div id="marketing" className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden">
        {/* Background decorative glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-[#2962ff]/20 to-[#00b0ff]/10 blur-[130px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#2962ff]/10 border border-[#2962ff]/30 text-xs font-medium text-[#2962ff]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t("landing.badge")}</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight">
              {t("landing.heroTitlePrefix")}{" "}
              <span className="bg-gradient-to-r from-[#2962ff] via-[#00b0ff] to-[#089981] bg-clip-text text-transparent">
                {t("landing.heroTitleHighlight")}
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-[#9aa0a6] max-w-2xl mx-auto leading-relaxed">
              {t("landing.heroSubtitle")}
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-4">
              <Link
                to="/chart/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-blue-600/30 text-sm transition-all hover:scale-[1.02]"
              >
                <span>{t("landing.launchApp")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/pricing/"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1e222d] hover:bg-[#2a2e39] text-white font-medium px-6 py-3.5 rounded-xl border border-[#2a2e39] text-sm transition-all"
              >
                <span>{t("landing.explorePlans")}</span>
                <ChevronRight className="w-4 h-4 text-[#787b86]" />
              </Link>
            </div>
            <p className="text-sm text-[#9aa0a6]">{t("subscription.benefit1")}</p>
            <p className="text-sm text-[#9aa0a6]">{t("subscription.benefit2")}</p>
          </div>

          {/* Interactive Terminal Showcase Preview */}
          <div className="mt-14 max-w-5xl mx-auto">
            <Link
              to="/chart/"
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl p-2 bg-[#1e222d]/80 border border-[#2a2e39] shadow-2xl backdrop-blur-sm group hover:border-[#2962ff]/50 transition-all cursor-pointer"
            >
              <div className="rounded-xl overflow-hidden bg-[#131722] border border-[#2a2e39]/60">
                {/* Mock Chart Header */}
                <div className="h-10 border-b border-[#2a2e39] bg-[#181a20] px-4 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f23645]/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff9800]/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#089981]/80" />
                    <span className="text-[#787b86] ml-2 font-mono">
                      {t("landing.terminalPreviewTitle")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[#2962ff] font-medium text-[11px] group-hover:underline">
                    <span>{t("landing.launchApp")}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Vector Chart Representation */}
                <div className="relative h-64 sm:h-80 md:h-96 w-full bg-[#131722] p-6 flex flex-col justify-between overflow-hidden">
                  {/* Subtle Grid Lines */}
                  <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 opacity-10 pointer-events-none">
                    {Array.from({ length: 24 }).map((_, i) => (
                      <div key={i} className="border-r border-b border-[#2962ff]" />
                    ))}
                  </div>

                  {/* Top Bar Indicator Chips */}
                  <div className="flex items-center gap-2 relative z-10 flex-wrap">
                    <span className="px-2.5 py-1 rounded bg-[#2962ff]/20 text-[#2962ff] text-xs font-semibold">
                      EMA Ribbon (20, 50, 100, 200)
                    </span>
                    <span className="px-2.5 py-1 rounded bg-[#089981]/20 text-[#089981] text-xs font-semibold">
                      RSI 14 · 62.40
                    </span>
                    <span className="px-2.5 py-1 rounded bg-[#ff9800]/20 text-[#ff9800] text-xs font-semibold">
                      MACD (12, 26, 9) Bullish Cross
                    </span>
                  </div>

                  {/* Center SVG Chart Artwork */}
                  <svg className="w-full h-40 sm:h-52 z-10 my-auto" viewBox="0 0 800 200" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2962ff" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#2962ff" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 0 160 Q 100 140, 200 120 T 400 90 T 600 60 T 800 30 L 800 200 L 0 200 Z"
                      fill="url(#chartGradient)"
                    />
                    <path
                      d="M 0 160 Q 100 140, 200 120 T 400 90 T 600 60 T 800 30"
                      fill="none"
                      stroke="#2962ff"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M 0 175 Q 120 165, 240 145 T 480 115 T 720 75 T 800 50"
                      fill="none"
                      stroke="#00b0ff"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      opacity="0.7"
                    />
                  </svg>

                  {/* Volume Sub-pane Mock */}
                  <div className="h-10 flex items-end gap-1.5 relative z-10 pt-2 border-t border-[#2a2e39]/60">
                    {[35, 50, 45, 60, 80, 55, 70, 90, 85, 100, 75, 95, 110, 80, 105, 120, 95, 130, 115, 140].map((h, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-t-sm ${i % 2 === 0 ? "bg-[#089981]/60" : "bg-[#f23645]/60"}`}
                        style={{ height: `${(h / 140) * 100}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Link>
          </div>

          {/* Feature highlights in four ordered rows */}
          <section className="mt-16 space-y-6" data-testid="homepage-native-benefits">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch has-[details[open]]:items-start" data-testid="homepage-feature-row-1">
              <FeatureCard
                icon={BarChart2}
                title={t("landing.feature1Title")}
                description={t("landing.feature1Desc")}
                color="text-[#2962ff]"
                background="bg-[#2962ff]/10"
                testId="homepage-charting"
              />
              <FeatureCard
                icon={Globe}
                title={t("landing.feature3Title")}
                description={t("landing.feature3Desc")}
                color="text-[#089981]"
                background="bg-[#089981]/10"
                testId="homepage-feeds"
              />
              <WorkspaceTemplateBenefit featured />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch has-[details[open]]:items-start" data-testid="homepage-feature-row-2">
              <NativeIndicatorBenefit featured />
              <FeatureCard
                icon={Code2}
                title={t("landing.feature2Title")}
                description={t("landing.feature2Desc")}
                note={t("landing.feature2MobileNote")}
                color="text-[#00b0ff]"
                background="bg-[#00b0ff]/10"
                testId="homepage-pine"
              />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-testid="homepage-feature-row-3">
              <FeatureCard
                icon={Bell}
                title={t("landing.feature4Title")}
                description={t("landing.feature4Desc")}
                color="text-[#ff9800]"
                background="bg-[#ff9800]/10"
                testId="homepage-alerts"
              />
              <FeatureCard
                icon={Calendar}
                title={t("landing.feature5Title")}
                description={t("landing.feature5Desc")}
                color="text-[#ab47bc]"
                background="bg-[#ab47bc]/10"
                testId="homepage-news"
              />
              <FeatureCard
                icon={Smartphone}
                title={t("landing.feature6Title")}
                description={t("landing.feature6Desc")}
                color="text-[#26a69a]"
                background="bg-[#26a69a]/10"
                testId="homepage-cloud-sync"
              />
            </div>
          </section>

          {/* Bottom Highlights: Open Source & iOS Mobile App */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6" data-testid="homepage-feature-row-4">
            {/* Open Source Card */}
            <div data-testid="homepage-open-source" className="rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-[#1e222d] via-[#1a1e29] to-[#1e222d] border border-[#2a2e39] shadow-xl relative overflow-hidden flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center border border-white/10 shadow-sm shrink-0">
                    <Github className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-bold text-white">
                    {t("landing.featureOpenSourceTitle")}
                  </h3>
                </div>
                <p className="text-sm text-[#9aa0a6] leading-relaxed">
                  {t("landing.featureOpenSourceDesc")}
                </p>
              </div>

              <div className="pt-2">
                <a
                  href="https://github.com/obilger/theHiFly-frontend"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#2a2e39] hover:bg-[#363a45] text-white hover:text-white px-4 py-2.5 rounded-xl border border-[#434651] font-semibold text-sm transition-all shadow-md group"
                >
                  <Github className="w-4 h-4 text-white" />
                  <span>{t("landing.viewOnGithub")}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#9aa0a6] group-hover:text-white transition-colors" />
                </a>
              </div>
            </div>

            {/* iOS Mobile App Card */}
            <div data-testid="homepage-mobile" className="rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-[#1e222d] via-[#1a1e29] to-[#1e222d] border border-[#2a2e39] shadow-xl relative overflow-hidden flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center border border-white/10 shadow-sm shrink-0">
                      <svg
                        className="w-5 h-5 fill-current text-white"
                        viewBox="0 0 170 170"
                        aria-hidden="true"
                      >
                        <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.66-7.79-11.89-14.24-5.23-7.98-9.4-16.79-12.51-26.43-3.11-9.64-4.67-19.14-4.67-28.5 0-13.68 3.58-25.07 10.74-34.17 7.16-9.1 16.14-13.78 26.94-14.04 4.8 0 10.15 1.34 16.05 4.01 5.9 2.68 9.77 4.09 11.61 4.24 1.77-.15 5.75-1.56 11.94-4.24 6.19-2.67 11.29-3.89 15.3-3.66 11.45.69 20.65 4.97 27.6 12.83-9.98 6.09-14.86 14.52-14.64 25.29.23 8.35 3.4 15.34 9.52 20.97 6.12 5.63 13.43 8.87 21.93 9.72-2.34 6.94-5.18 13.73-8.52 20.36m-30.74-107.57c0 4.17-1.32 8.44-3.96 12.8-2.64 4.36-6.17 7.78-10.59 10.26-2.58 1.4-5.26 2.37-8.03 2.92-.37-.8-.58-1.74-.63-2.81-.11-4.06 1.13-8.25 3.72-12.57 2.59-4.32 6.09-7.7 10.5-10.14 2.69-1.51 5.39-2.51 8.1-3 .59 1.42.89 2.27.89 2.54z" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      {t("landing.featureIosTitle")}
                    </h3>
                  </div>

                  {/* Coming Soon Badge */}
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#2962ff]/15 text-[#00b0ff] border border-[#2962ff]/30">
                    {t("landing.iosComingSoon")}
                  </span>
                </div>

                <p className="text-sm text-[#9aa0a6] leading-relaxed">
                  {t("landing.featureIosDesc")}
                </p>
              </div>

              <div className="pt-2">
                <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#131722]/60 border border-[#2a2e39] text-[#787b86] text-xs font-medium cursor-default select-none">
                  <svg
                    className="w-4 h-4 fill-current text-[#9aa0a6]"
                    viewBox="0 0 170 170"
                    aria-hidden="true"
                  >
                    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.66-7.79-11.89-14.24-5.23-7.98-9.4-16.79-12.51-26.43-3.11-9.64-4.67-19.14-4.67-28.5 0-13.68 3.58-25.07 10.74-34.17 7.16-9.1 16.14-13.78 26.94-14.04 4.8 0 10.15 1.34 16.05 4.01 5.9 2.68 9.77 4.09 11.61 4.24 1.77-.15 5.75-1.56 11.94-4.24 6.19-2.67 11.29-3.89 15.3-3.66 11.45.69 20.65 4.97 27.6 12.83-9.98 6.09-14.86 14.52-14.64 25.29.23 8.35 3.4 15.34 9.52 20.97 6.12 5.63 13.43 8.87 21.93 9.72-2.34 6.94-5.18 13.73-8.52 20.36m-30.74-107.57c0 4.17-1.32 8.44-3.96 12.8-2.64 4.36-6.17 7.78-10.59 10.26-2.58 1.4-5.26 2.37-8.03 2.92-.37-.8-.58-1.74-.63-2.81-.11-4.06 1.13-8.25 3.72-12.57 2.59-4.32 6.09-7.7 10.5-10.14 2.69-1.51 5.39-2.51 8.1-3 .59 1.42.89 2.27.89 2.54z" />
                  </svg>
                  <span>App Store · {t("landing.iosComingSoon")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
