import { useLayoutEffect, useRef, useState } from "react";
import { Purchases } from "@revenuecat/purchases-js";
import axios from "axios";
import { BACKEND_URL } from "@/lib/backendUrl";

export async function authenticatedPortalUrl(userId, signal) {
  try {
    const { data } = await axios.post(`${BACKEND_URL}/api/subscription/web/portal`,
      { expected_user_id: userId }, { signal, timeout: 15000 });
    const url = data?.management_url;
    if (typeof url === "string" &&
        /^https:\/\/billing\.revenuecat\.com\/app[\w-]+\/sub[\w-]+\?token=[\w.~%=-]+$/.test(url)) return url;
  } catch (error) {
    if (signal.aborted || axios.isCancel(error) || [401, 403, 409].includes(error.response?.status)) throw error;
  }
  return null;
}

// Resolve on demand. Never persist the personal portal URL in state or storage.
export async function billingPortalUrl(userId, sdk) {
  if (!userId || sdk.getAppUserId() !== userId) return null;
  const info = await sdk.getCustomerInfo();
  if (sdk.getAppUserId() !== userId) return null;
  const subscriptions = Object.values(info?.subscriptionsByProductIdentifier || {});
  const web = subscriptions.filter((sub) => sub.isActive && sub.store === "rc_billing");
  const candidates = [...web.map((sub) => sub.managementURL), info?.managementURL];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.startsWith("https://")) continue;
    try {
      const url = new URL(candidate);
      if (url.origin === "https://api.revenuecat.com" && !url.username && !url.password &&
          url.pathname.startsWith("/rcbilling/v1/customerportal/")) return url.href;
    } catch {
      // Ignore malformed URLs without exposing the link in logs.
    }
  }
  return null;
}

export function useBillingPortal(userId, navigate = url => window.location.assign(url)) {
  const [state, setState] = useState("idle");
  const request = useRef(null);
  useLayoutEffect(() => {
    setState("idle");
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [userId]);

  const open = async () => {
    if (!userId || request.current) return;
    const token = new AbortController();
    request.current = token;
    setState("loading");
    let navigating = false;
    try {
      const direct = await authenticatedPortalUrl(userId, token.signal);
      if (request.current !== token) return;
      if (direct) {
        navigate(direct);
        navigating = true;
        return;
      }
      const sdk = Purchases.getSharedInstance();
      const url = await billingPortalUrl(userId, sdk);
      if (request.current !== token) return;
      if (url && sdk === Purchases.getSharedInstance() && sdk.getAppUserId() === userId) {
        navigate(url);
        navigating = true;
        return;
      }
    } catch {
      // The SDK may be unavailable or still initializing.
    } finally {
      if (request.current === token) {
        request.current = null;
        setState(navigating ? "idle" : "unavailable");
      }
    }
  };

  return { open, state };
}
