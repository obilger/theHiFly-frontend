// Keep the token out of the visible URL and the current history entry.
// Return it only to the caller, which holds it in component memory.
export function takePasswordResetToken(location, history) {
  const clean = new URL(location.href);
  const token = clean.searchParams.get("reset_token") || clean.searchParams.get("token");
  if (!clean.searchParams.has("reset_token") && !clean.searchParams.has("token")) return null;

  clean.searchParams.delete("reset_token");
  clean.searchParams.delete("token");
  history.replaceState(history.state, "", clean.href);
  return token || null;
}
