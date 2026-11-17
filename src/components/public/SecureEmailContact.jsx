import React, { useState, useEffect } from "react";
import { Mail, ExternalLink } from "lucide-react";
import { fetchSupportEmail, fetchDpoEmail, getCachedSupportEmail, getCachedDpoEmail, openMailClient } from "@/lib/emailObfuscation";
import { useTranslation } from "@/i18n/LanguageContext";

/**
 * Anti-scraping Email Button / Display.
 * Prevents raw email or mailto href from appearing in HTML source or initial DOM.
 * Dynamically retrieves configured support or DPO email from backend settings.
 * Renders an interactive button that opens mail client and reveals email upon click.
 */
export default function SecureEmailContact({ subject = "", className = "", type = "support" }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  const [activeEmail, setActiveEmail] = useState(
    type === "dpo" ? getCachedDpoEmail() : getCachedSupportEmail()
  );

  useEffect(() => {
    const fetcher = type === "dpo" ? fetchDpoEmail : fetchSupportEmail;
    fetcher().then((email) => {
      setActiveEmail(email);
    });
  }, [type]);

  const handleClick = (e) => {
    e.preventDefault();
    setRevealed(true);
    openMailClient(activeEmail, subject);
  };

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      {revealed ? (
        <span className="font-semibold text-white select-all">
          {activeEmail}
        </span>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2962ff]/15 hover:bg-[#2962ff]/25 text-[#2962ff] text-xs font-semibold transition-colors border border-[#2962ff]/30 cursor-pointer"
          title={t("landing.composeEmail")}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>{t("landing.composeEmail")}</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
