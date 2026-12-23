// Match only known API and native bridge responses. Never render diagnostics.
const apiKeys = new Map([
  ["Invalid email or password", "auth.invalidEmailOrPassword"],
  ["Unconfirmed email address. Check your inbox.", "auth.unconfirmedEmail"],
  ["Too many attempts. Try again in 15 minutes.", "auth.tooManyAttempts"],
  ["An account already exists with this email", "auth.accountAlreadyExists"],
  ["Invalid or expired reset token", "auth.invalidOrExpiredToken"],
  ["Reset token has expired", "auth.invalidOrExpiredToken"],
]);

export const authErrorKey = (detail) => apiKeys.get(detail) || "auth.genericError";

export const googleErrorKey = (detail) => {
  switch (detail) {
    case "access_denied":
      return "auth.googleCancelled";
    case "Multiple accounts match this Google email. Please contact support.":
      return "auth.googleConflict";
    case "Google sign-in on iOS requires the theHiFly development build. Use email/password in Expo Go.":
      return "auth.googleExpoGo";
    case "Secure OAuth is unavailable in this browser. Please use HTTPS and retry.":
      return "auth.googleHttps";
    default:
      return "auth.googleFailed";
  }
};
