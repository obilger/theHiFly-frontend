import React, { useState, useEffect } from "react";
import axios from "axios";
import { Mail, Send, ShieldCheck } from "lucide-react";
import PublicLayout from "@/components/public/PublicLayout";
import { useTranslation } from "@/i18n/LanguageContext";
import { fetchSupportEmail, getCachedSupportEmail, openMailClient } from "@/lib/emailObfuscation";

export default function SupportPage() {
  const { t } = useTranslation();
  const [emailRevealed, setEmailRevealed] = useState(false);
  const [supportEmail, setSupportEmail] = useState(getCachedSupportEmail());
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [contactStatus, setContactStatus] = useState(null);

  useEffect(() => {
    fetchSupportEmail().then((email) => {
      setSupportEmail(email);
    });
  }, []);

  const handleRevealOrMail = (e) => {
    e.preventDefault();
    setEmailRevealed(true);
    openMailClient(supportEmail, "theHiFly Support Inquiry");
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactSending(true);
    setContactStatus(null);
    const backendUrl = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000";
    try {
      const res = await axios.post(`${backendUrl}/api/support/contact`, {
        name: contactName,
        email: contactEmail,
        subject: contactSubject,
        message: contactMessage,
      });
      if (res.data?.ok) {
        setContactStatus({
          type: "success",
          message: t("landing.supportMessageSent"),
        });
        setContactName("");
        setContactEmail("");
        setContactSubject("");
        setContactMessage("");
      } else {
        setContactStatus({
          type: "error",
          message: res.data?.detail || t("landing.supportMessageError"),
        });
      }
    } catch (err) {
      setContactStatus({
        type: "error",
        message: err.response?.data?.detail || t("landing.supportMessageFailed"),
      });
    } finally {
      setContactSending(false);
    }
  };

  return (
    <PublicLayout>
      <div id="support" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-10">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2962ff]/10 border border-[#2962ff]/30 text-xs font-semibold text-[#2962ff]">
              <Mail className="w-3.5 h-3.5" />
              <span>{t("landing.helpdeskBadge")}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              {t("landing.helpdeskTitle")}
            </h1>
            <p className="text-sm sm:text-base text-[#9aa0a6] max-w-xl mx-auto">
              {t("landing.helpdeskSubtitle")}
            </p>
          </div>

          {/* Direct Email Card with JavaScript Obfuscation & Safe Browsing Protection */}
          <div className="bg-[#1e222d] border border-[#2a2e39] rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#2962ff]/10 text-[#2962ff] flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-[#787b86] font-medium">{t("landing.directEmailSupport")}</div>
                {emailRevealed ? (
                  <span className="text-white font-semibold select-all font-mono">
                    {supportEmail}
                  </span>
                ) : (
                  <span className="text-[#9aa0a6] text-xs font-medium flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#089981]" />
                    <span>Protected anti-scraping</span>
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleRevealOrMail}
              className="text-xs bg-[#2962ff]/15 hover:bg-[#2962ff]/25 text-[#2962ff] px-3.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 border border-[#2962ff]/30 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{emailRevealed ? t("landing.composeEmail") : t("landing.composeEmail")}</span>
            </button>
          </div>

          {/* Support Form */}
          <form onSubmit={handleContactSubmit} className="bg-[#1e222d] border border-[#2a2e39] rounded-2xl p-6 sm:p-8 space-y-5">
            {contactStatus && (
              <div
                className={`p-4 rounded-xl text-sm font-medium ${
                  contactStatus.type === "success"
                    ? "bg-[#089981]/15 border border-[#089981]/30 text-[#089981]"
                    : "bg-[#f23645]/15 border border-[#f23645]/30 text-[#f23645]"
                }`}
              >
                {contactStatus.message}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#9aa0a6] uppercase tracking-wider mb-2">
                  {t("landing.yourName")}
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t("landing.yourNamePlaceholder")}
                  className="w-full bg-[#131722] border border-[#2a2e39] rounded-xl px-4 py-2.5 text-white placeholder-[#50535e] focus:outline-none focus:border-[#2962ff] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#9aa0a6] uppercase tracking-wider mb-2">
                  {t("landing.yourEmail")}
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder={t("landing.yourEmailPlaceholder")}
                  className="w-full bg-[#131722] border border-[#2a2e39] rounded-xl px-4 py-2.5 text-white placeholder-[#50535e] focus:outline-none focus:border-[#2962ff] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9aa0a6] uppercase tracking-wider mb-2">
                {t("landing.subject")}
              </label>
              <input
                type="text"
                required
                value={contactSubject}
                onChange={(e) => setContactSubject(e.target.value)}
                placeholder={t("landing.subjectPlaceholder")}
                className="w-full bg-[#131722] border border-[#2a2e39] rounded-xl px-4 py-2.5 text-white placeholder-[#50535e] focus:outline-none focus:border-[#2962ff] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9aa0a6] uppercase tracking-wider mb-2">
                {t("landing.yourMessage")}
              </label>
              <textarea
                required
                rows={5}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder={t("landing.yourMessagePlaceholder")}
                className="w-full bg-[#131722] border border-[#2a2e39] rounded-xl px-4 py-3 text-white placeholder-[#50535e] focus:outline-none focus:border-[#2962ff] text-sm resize-y"
              />
            </div>

            <div className="space-y-3">
              <button
                type="submit"
                disabled={contactSending}
                className="w-full sm:w-auto px-6 py-3 bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-50"
              >
                {contactSending ? (
                  <span>{t("landing.sending")}</span>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{t("landing.sendMessage")}</span>
                  </>
                )}
              </button>
              <p className="text-xs text-[#787b86] leading-relaxed">
                {t("landing.contactFormGdprNotice")}
              </p>
            </div>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
