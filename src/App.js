import "@/App.css";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import ChartPage from "@/pages/ChartPage";
import AdminPage from "@/pages/AdminPage";
import MarketingPage from "@/pages/MarketingPage";
import PricingPage from "@/pages/PricingPage";
import SupportPage from "@/pages/SupportPage";
import PrivacyPage from "@/pages/PrivacyPage";
import TermsPage from "@/pages/TermsPage";
import LegalPage from "@/pages/LegalPage";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { AuthCallback } from "@/components/auth/AuthCallback";
import { AuthVerifyCallback } from "@/components/auth/AuthVerifyCallback";
import { ADMIN_PATH } from "@/lib/adminPath";
import { LanguageProvider } from "@/i18n/LanguageContext";
import MaintenanceView from "@/components/maintenance/MaintenanceView";

const AppRouter = () => {
  const { config, user, bypassToken, refreshConfig } = useAuth();
  const location = useLocation();

  // If maintenance is enabled, and user is neither admin nor has a valid bypass token
  const isMaintenanceActive = Boolean(config?.maintenance_enabled);
  const isAdminOrBypassed = Boolean(user?.is_admin || bypassToken);

  // Admin page itself is excluded so admin can access login if needed
  const isAdminRoute = location.pathname.startsWith(`/${ADMIN_PATH}`);

  if (isMaintenanceActive && !isAdminOrBypassed && !isAdminRoute) {
    return (
      <MaintenanceView
        maintenanceUntil={config?.maintenance_until}
        onCheckAvailability={refreshConfig}
      />
    );
  }

  return (
    <>
      {isMaintenanceActive && isAdminOrBypassed && (
        <div className="bg-[#e55229] text-white text-[11px] font-semibold text-center py-1.5 px-4 sticky top-0 z-[999999] shadow-md flex items-center justify-center gap-2">
          <span>🛠️ Mode Maintenance Actif (Aperçu Administrateur) — Le site public affiche la page de maintenance.</span>
        </div>
      )}
      <Routes>
        <Route path="/" element={<MarketingPage />} />
        <Route path="/marketing" element={<MarketingPage />} />
        <Route path="/marketing/" element={<MarketingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/pricing/" element={<PricingPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/support/" element={<SupportPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/privacy/" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/terms/" element={<TermsPage />} />
        <Route path="/legal" element={<LegalPage />} />
        <Route path="/legal/" element={<LegalPage />} />
        <Route path="/chart" element={<ChartPage />} />
        <Route path="/chart/" element={<ChartPage />} />
        <Route path="/app" element={<ChartPage />} />
        <Route path="/app/" element={<ChartPage />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/auth/verify" element={<AuthVerifyCallback />} />
        <Route path="/auth/verify/" element={<AuthVerifyCallback />} />
        <Route path="/api/auth/verify-email" element={<AuthVerifyCallback />} />
        <Route path={`/${ADMIN_PATH}`} element={<AdminPage />} />
        <Route path={`/${ADMIN_PATH}/`} element={<AdminPage />} />
      </Routes>
    </>
  );
};

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <AppRouter />
          <Toaster
            theme="dark"
            position="bottom-center"
            style={{ zIndex: 99999 }}
            toastOptions={{ style: { background: "#1e222d", border: "1px solid #2a2e39", color: "#d1d4dc" } }}
          />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
