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

    const backendUrl = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000";

    axios
      .get(`${backendUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
        headers: { Accept: "application/json" },
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 400,
      })
      .then((res) => {
        const status = res.data?.status;
        if (status === "ok") {
          navigate("/chart?verified=1", { replace: true });
        } else if (status === "expired") {
          navigate("/chart?verified=expired", { replace: true });
        } else if (status === "invalid") {
          navigate("/chart?verified=invalid", { replace: true });
        } else {
          const loc = res.headers?.location || "";
          if (loc.includes("verified=")) {
            const match = loc.match(/verified=([a-zA-Z0-9]+)/);
            navigate(`/chart?verified=${match ? match[1] : "1"}`, { replace: true });
          } else {
            navigate("/chart?verified=1", { replace: true });
          }
        }
      })
      .catch((err) => {
        const loc = err?.response?.headers?.location || "";
        if (loc.includes("verified=")) {
          const match = loc.match(/verified=([a-zA-Z0-9]+)/);
          navigate(`/chart?verified=${match ? match[1] : "invalid"}`, { replace: true });
        } else {
          navigate("/chart?verified=invalid", { replace: true });
        }
      });
  }, [location, navigate]);

  return (
    <div className="h-screen w-screen grid place-items-center bg-[#131722] text-[#787b86]" data-testid="auth-verify-callback">
      <Loader2 className="animate-spin" />
    </div>
  );
};
