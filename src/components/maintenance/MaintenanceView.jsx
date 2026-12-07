import { BACKEND_URL } from "@/lib/backendUrl";
import React, { useState, useEffect } from "react";
import { Wrench, RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";
import axios from "axios";

export default function MaintenanceView({ onCheckAvailability, maintenanceUntil }) {
  const { t, lang, setLang } = useTranslation();
  const [checking, setChecking] = useState(false);
  const [timeFormatted, setTimeFormatted] = useState("");

  const supportedLanguages = ["en", "fr", "de", "es", "it"];

  useEffect(() => {
    if (!maintenanceUntil) {
      setTimeFormatted("");
      return;
    }
    try {
      const d = new Date(maintenanceUntil);
      if (!isNaN(d.getTime())) {
        const localeMap = {
          fr: "fr-FR",
          en: "en-US",
          de: "de-DE",
          es: "es-ES",
          it: "it-IT",
        };
        const loc = localeMap[lang] || "en-US";
        const formatted = d.toLocaleString(loc, {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZoneName: "short",
        });
        setTimeFormatted(formatted);
      }
    } catch (_) {
      setTimeFormatted(maintenanceUntil);
    }
  }, [maintenanceUntil, lang]);

  const handleManualCheck = async () => {
    setChecking(true);
    try {
      if (onCheckAvailability) {
        await onCheckAvailability();
      } else {
        const res = await axios.get(`${BACKEND_URL}/api/auth/config`);
        if (!res.data.maintenance_enabled) {
          window.location.reload();
        }
      }
    } catch (_) {
    } finally {
      setTimeout(() => setChecking(false), 600);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0e14] text-white flex flex-col justify-between p-6 sm:p-10 selection:bg-[#2962ff]/30">
      {/* Background radial glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-b from-[#2962ff]/15 via-[#00b0ff]/5 to-transparent blur-[140px] rounded-full" />
      </div>

      {/* Header with Logo and Language Selector */}
      <header className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <img src="/logo192.png" alt="theHiFly" className="w-8 h-8 rounded-lg shadow-md shadow-[#2962ff]/20" />
          <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-white to-[#9aa0a6] bg-clip-text text-transparent">
            theHiFly
          </span>
        </div>

        {/* Language selector without flags */}
        <div className="flex items-center gap-1.5 bg-[#131722] border border-[#2a2e39] rounded-lg p-1">
          {supportedLanguages.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                lang === code
                  ? "bg-[#2962ff] text-white shadow-sm"
                  : "text-[#787b86] hover:text-white"
              }`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      {/* Main Center Maintenance Card */}
      <main className="relative z-10 max-w-xl w-full mx-auto text-center my-auto py-12 px-4 sm:px-8 space-y-6">
        {/* Animated Icon Badge */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-[#1e222d] to-[#131722] border border-[#2a2e39] shadow-xl shadow-black/40 relative">
          <Wrench className="w-9 h-9 text-[#2962ff] animate-pulse" />
          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00b0ff] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#2962ff]"></span>
          </span>
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {t("maintenance.title")}
          </h1>
          <p className="text-sm sm:text-base text-[#9aa0a6] leading-relaxed">
            {t("maintenance.subtitle")}
          </p>
        </div>

        {/* Estimated Return Box */}
        <div className="p-4 rounded-xl bg-[#131722]/80 border border-[#2a2e39] backdrop-blur-sm max-w-md mx-auto">
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#00b0ff]">
            <span>
              {timeFormatted
                ? t("maintenance.estimatedReturn", { time: timeFormatted })
                : t("maintenance.returnSoon")}
            </span>
          </div>
        </div>

        {/* Action Button & Auto Refresh Notice */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={handleManualCheck}
            disabled={checking}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs sm:text-sm font-semibold transition shadow-lg shadow-[#2962ff]/20 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? "animate-spin" : ""}`} />
            <span>{checking ? t("maintenance.statusChecking") : t("maintenance.retryButton")}</span>
          </button>
          <p className="text-[11px] text-[#787b86]">
            {t("maintenance.autoRefreshNotice")}
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-xs text-[#787b86] max-w-5xl mx-auto w-full">
        <p>© {new Date().getFullYear()} theHiFly. All rights reserved.</p>
      </footer>
    </div>
  );
}
