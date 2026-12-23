const ACCESS_TOKEN_KEY = "auth_access_token";
const LEGACY_TOKEN_KEY = "auth_token";

export function createBrowserCredentialPolicy(storage, isNative) {
  const clear = () => {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(LEGACY_TOKEN_KEY);
  };

  return {
    clear,
    clearLegacyBrowserTokens() {
      if (!isNative()) clear();
    },
    readNativeAccessToken() {
      return isNative()
        ? storage.getItem(ACCESS_TOKEN_KEY) || storage.getItem(LEGACY_TOKEN_KEY)
        : null;
    },
    acceptAccessToken(token) {
      if (isNative() && typeof token === "string" && token) {
        storage.setItem(ACCESS_TOKEN_KEY, token);
        return token;
      }
      return null;
    },
  };
}

export function userWithoutCredentials(data) {
  if (data == null) return data;
  const user = { ...data };
  delete user.access_token;
  delete user.session_token;
  delete user.refresh_token;
  return user;
}
