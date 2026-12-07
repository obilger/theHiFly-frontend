import React, { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { TrendingUp, ArrowRight, Globe, Github, Clock, Sun, Moon } from "lucide-react";
import "./public-theme.css";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { useTranslation } from "@/i18n/LanguageContext";
import PublicSeo from "@/components/public/PublicSeo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
  { code: "it", label: "Italiano" },
];

export default function PublicLayout({ children }) {
  const { user, config } = useAuth();
  const { t, lang, setLang } = useTranslation();
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState("login");
  const [publicTheme, setPublicTheme] = useState(() => {
    try {
      const savedTheme = window.localStorage.getItem("thehifly-public-theme-choice");
      if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    } catch {
      // Fall back to the browser preference when storage is unavailable.
    }
    return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  });

  // Follow the browser/OS theme until the visitor explicitly chooses one.
  useEffect(() => {
    const mediaQuery = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!mediaQuery) return undefined;
    const syncWithSystem = (event) => {
      try {
        if (!window.localStorage.getItem("thehifly-public-theme-choice")) {
          setPublicTheme(event.matches ? "light" : "dark");
        }
      } catch {
        setPublicTheme(event.matches ? "light" : "dark");
      }
    };
    mediaQuery.addEventListener?.("change", syncWithSystem);
    return () => mediaQuery.removeEventListener?.("change", syncWithSystem);
  }, []);

  const togglePublicTheme = () => {
    const nextTheme = publicTheme === "dark" ? "light" : "dark";
    setPublicTheme(nextTheme);
    try {
      window.localStorage.setItem("thehifly-public-theme-choice", nextTheme);
    } catch {
      // The selection remains active for this session.
    }
  };
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  useEffect(() => {
    const v = searchParams.get("verified");
    if (!v) return;
    if (v === "1") {
      toast.success(t("auth.emailConfirmedCanLogin"));
      setAuthOpen(true);
    } else {
      toast.error(v === "expired" ? t("chart.linkExpired") : t("chart.linkInvalid"));
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("verified");
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, t]);

  const navLinks = [
    { label: t("nav.features"), path: "/" },
    { label: t("nav.pricing"), path: "/pricing/" },
    { label: t("nav.support"), path: "/support/" },
    { label: t("nav.privacy"), path: "/privacy/" },
    { label: t("nav.terms"), path: "/terms/" },
  ];

  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  const localizedPath = (path) => path + (lang === "en" ? "" : "?lang=" + lang);

  const handleLanguageChange = (languageCode) => {
    setLang(languageCode);
    const nextParams = new URLSearchParams(searchParams);
    if (languageCode === "en") {
      nextParams.delete("lang");
    } else {
      nextParams.set("lang", languageCode);
    }
    setSearchParams(nextParams);
  };

  const isActive = (path) => {
    const cur = location.pathname;
    if (path === "/") {
      return cur === "/" || cur === "/marketing" || cur === "/marketing/";
    }
    const cleanCur = cur.endsWith("/") ? cur : `${cur}/`;
    const cleanPath = path.endsWith("/") ? path : `${path}/`;
    return cleanCur === cleanPath;
  };

  return (
    <>
      <PublicSeo />
      <div data-public-theme={publicTheme} className="public-site min-h-screen bg-[#131722] text-[#d1d4dc] font-sans selection:bg-[#2962ff] selection:text-white flex flex-col">
      {/* ── Top Announcement Banner when signups closed ────────────────── */}
      {config?.signup_enabled === false && (
        <div data-testid="public-waitlist-banner" className="bg-gradient-to-r from-red-950/90 via-red-900/80 to-red-950/90 border-b border-red-500/30 px-4 py-2 text-xs text-red-200">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse shrink-0"></span>
              <span>{t("auth.waitlistBannerText")}</span>
            </div>
            <button
              type="button"
              data-testid="banner-waitlist-button"
              onClick={() => { setAuthTab("register"); setAuthOpen(true); }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500 hover:bg-red-600 text-white font-semibold shadow-sm transition-colors text-[11px] shrink-0 cursor-pointer"
            >
              <Clock className="w-3 h-3" />
              <span>{t("auth.waitlistBannerButton")}</span>
            </button>
          </div>
        </div>
      )}

      {/* ── Top Navigation Bar ────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-[#1e222d]/90 backdrop-blur-md border-b border-[#2a2e39]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <Link to={localizedPath("/")} className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#2962ff] to-[#00b0ff] flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">
              theHiFly
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-3 text-sm font-medium">
            {navLinks.map((item) => (
              <Link
                key={item.path}
                to={localizedPath(item.path)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  isActive(item.path)
                    ? "text-white bg-[#2a2e39]/80 font-semibold"
                    : "text-[#9aa0a6] hover:text-white hover:bg-[#2a2e39]/50"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Action CTAs & Language Switcher */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              data-testid="public-theme-toggle"
              onClick={togglePublicTheme}
              aria-label={publicTheme === "dark" ? t("settings.lightTheme") || "Switch to light theme" : t("settings.darkTheme") || "Switch to dark theme"}
              aria-pressed={publicTheme === "light"}
              title={publicTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#363a45]/50 bg-[#2a2e39]/60 text-[#d1d4dc] hover:bg-[#2a2e39] transition-colors"
            >
              {publicTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Language Switcher Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="public-language-selector"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2a2e39]/60 hover:bg-[#2a2e39] text-xs font-semibold text-[#d1d4dc] transition-colors border border-[#363a45]/50"
                  title={t("settings.selectLanguage")}
                >
                  <span className="uppercase text-[11px] text-[#d1d4dc] font-semibold">{currentLang.code.toUpperCase()}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-32 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] shadow-xl rounded-xl p-1 z-50"
              >
                {LANGUAGES.map((item) => (
                  <DropdownMenuItem
                    key={item.code}
                    onClick={() => handleLanguageChange(item.code)}
                    className={`flex items-center px-2.5 py-1.5 rounded-lg text-xs cursor-pointer focus:bg-[#2a2e39] focus:text-white transition-colors ${
                      item.code === lang ? "bg-[#2962ff]/15 text-[#2962ff] font-semibold" : "text-[#d1d4dc]"
                    }`}
                  >
                    <span>{item.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {!user ? (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="hidden sm:inline-flex text-xs font-semibold px-3 py-2 rounded-lg text-white hover:bg-[#2a2e39] transition-colors"
              >
                {t("nav.signIn")}
              </button>
            ) : null}

            {/* Open Advanced Charts CTA Button */}
            <Link
              to={localizedPath("/chart/")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2 rounded-lg shadow-md shadow-blue-600/30 transition-all hover:shadow-blue-600/50 hover:translate-y-[-1px]"
            >
              <span>{t("nav.openCharts")}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="flex-1">{children}</main>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="bg-[#0c0e14] border-t border-[#2a2e39] py-12 text-xs text-[#787b86]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-[#2962ff] flex items-center justify-center text-white">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <span className="font-bold text-white text-sm">theHiFly</span>
              <span className="text-[#434651]">|</span>
              <span>© {new Date().getFullYear()} theHiFly. {t("landing.allRightsReserved")}</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              {navLinks.map((item) => (
                <Link key={item.path} to={localizedPath(item.path)} className="hover:text-white transition-colors">
                  {item.path === "/privacy/" ? (t("nav.privacyPolicy") || item.label) : item.label}
                </Link>
              ))}
              <Link to={localizedPath("/legal/")} className="hover:text-white transition-colors">
                {t("nav.legal")}
              </Link>
              <a
                href="https://github.com/obilger/theHiFly-frontend"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                title={t("nav.openSource")}
              >
                <Github className="w-4 h-4 text-[#9aa0a6] hover:text-white transition-colors" />
                <span>{t("nav.openSource")}</span>
              </a>
              <Link to={localizedPath("/chart/")} target="_blank" rel="noopener noreferrer" className="text-[#2962ff] hover:underline font-medium">
                {t("nav.openCharts")} →
              </Link>
            </div>
          </div>

          <div className="text-[11px] text-[#50535e] border-t border-[#1e222d] pt-6 leading-relaxed">
            {t("landing.disclaimerText")}
          </div>
        </div>
      </footer>

      {/* Auth Modal for Sign In */}
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialTab={authTab} />
      </div>
    </>
  );
}
