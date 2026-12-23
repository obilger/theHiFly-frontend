const RECHECK_INTERVAL_MS = 5 * 60 * 1000;
const MIN_RECHECK_DELAY_MS = 250;

// Use elapsed monotonic time, not the browser's adjustable wall clock.
// Start at request issuance so network delay never extends the server lease.
export function entitlementTiming(status, requestStartedAt) {
  if (status?.has_access !== true) return null;
  const lease = status.access_valid_for_ms;
  const deadline = Number.isFinite(lease) && lease >= 0 ? requestStartedAt + lease : null;
  const paid = status.subscription_remaining_ms;
  const renewalCheck = Number.isFinite(paid) && paid > 0
    ? requestStartedAt + paid + MIN_RECHECK_DELAY_MS : Infinity;
  return { deadline, checkAt: Math.min(deadline ?? Infinity, renewalCheck, requestStartedAt + RECHECK_INTERVAL_MS) };
}

export function entitlementExpired(timing, now) {
  return timing?.deadline != null && now >= timing.deadline;
}

export function entitlementRecheckDelay(timing, now) {
  if (!timing) return null;
  const remaining = timing.checkAt - now;
  // A short floor for already elapsed leases avoids tight request loops;
  // access is hidden during the wait.
  return remaining <= 0 ? MIN_RECHECK_DELAY_MS : Math.ceil(remaining);
}
