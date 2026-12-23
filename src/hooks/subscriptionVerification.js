// Only a fresh server check can confirm the account's subscription.
// Generic access includes trials and legacy users. SDK data alone is insufficient.
export function verifiedSubscription(result) {
  return result?.provider_verified === true && result.has_active_subscription === true &&
    result.has_access === true && result.status === "active" &&
    ["restored", "already_active"].includes(result.sync_result);
}

export function verificationMessage(result) {
  if (verifiedSubscription(result)) {
    return result.sync_result === "already_active" ? "alreadyActive" : "restoreSuccess";
  }
  if (result?.sync_result === "verification_pending") return "verificationPending";
  if (result?.provider_verified && result.sync_result === "no_active_subscription") {
    return result.is_trial ? "noSubscriptionTrial" : "noActiveSubscription";
  }
  return "verificationUnavailable";
}

export function checkoutMessage(result) {
  if (verifiedSubscription(result)) return "alreadyActive";
  return result?.provider_verified || result?.sync_result === "verification_pending"
    ? "verificationPending" : "verificationUnavailable";
}

export function clearPendingCheckout(userId) {
  let found = false;
  for (const name of ["sessionStorage", "localStorage"]) {
    try {
      const storage = window[name];
      if (storage.getItem("pending_stripe_checkout") === userId) {
        found = true;
        storage.removeItem("pending_stripe_checkout");
      }
    } catch {
      // Storage may be disabled in private browsing.
    }
  }
  return found;
}
