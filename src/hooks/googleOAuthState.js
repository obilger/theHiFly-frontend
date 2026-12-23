const STORAGE_KEY = "thehifly_google_oauth_state";
const MAX_AGE_MS = 10 * 60 * 1000;

export function rememberGoogleOAuthState(storage, transaction) {
  storage.setItem(STORAGE_KEY, JSON.stringify(transaction));
}

export function takeMatchingGoogleOAuthState(storage, receivedState, now = Date.now()) {
  if (!receivedState) return null;
  let stored;
  try {
    stored = JSON.parse(storage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
  if (!stored || stored.state !== receivedState) return null;

  storage.removeItem(STORAGE_KEY);
  if (!Number.isFinite(stored.createdAt) || stored.createdAt > now ||
      now - stored.createdAt > MAX_AGE_MS ||
      typeof stored.codeVerifier !== "string" || !stored.codeVerifier) {
    return null;
  }
  const returnPath = typeof stored.returnPath === "string" &&
    stored.returnPath.startsWith("/") && !stored.returnPath.startsWith("//")
    ? stored.returnPath : "/chart";
  return { codeVerifier: stored.codeVerifier, returnPath };
}
