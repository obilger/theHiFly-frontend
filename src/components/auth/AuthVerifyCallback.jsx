import { BACKEND_URL } from "@/lib/backendUrl";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import axios from "axios";

export const AuthVerifyCallback = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const params = new URLSearchParams(location.search);
    const token = params.get("token");

    if (!token) {
      navigate("/chart?verified=invalid", { replace: true });
      return;
    }

    const backendUrl = BACKEND_URL;

    axios
      .get(`${backendUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
        headers: { Accept: "application/json" },
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 400,
      })
      .then(({ data }) => {
        const status = data?.status;
        const result = status === "ok" ? "1" : status === "expired" ? "expired" : "invalid";
        navigate(`/chart?verified=${result}`, { replace: true });
      })
      .catch(() => navigate("/chart?verified=invalid", { replace: true }));
  }, [location, navigate]);

  return (
    <div className="h-screen w-screen grid place-items-center bg-[#131722] text-[#787b86]" data-testid="auth-verify-callback">
      <Loader2 className="animate-spin" />
    </div>
  );
};
