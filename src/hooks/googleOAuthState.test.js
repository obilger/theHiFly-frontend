import { rememberGoogleOAuthState, takeMatchingGoogleOAuthState } from "./googleOAuthState";

const now = 1000000;
const start = (storage, state, createdAt = now) =>
  rememberGoogleOAuthState(storage, { state, createdAt, codeVerifier: "synthetic", returnPath: "/chart" });

beforeEach(() => localStorage.clear());

test("a missing or unrelated callback leaves the pending transaction intact", () => {
  start(localStorage, "current");
  expect(takeMatchingGoogleOAuthState(localStorage, "", now)).toBeNull();
  expect(takeMatchingGoogleOAuthState(localStorage, "unrelated", now)).toBeNull();
  expect(takeMatchingGoogleOAuthState(localStorage, "current", now)).toEqual({
    codeVerifier: "synthetic", returnPath: "/chart",
  });
  expect(takeMatchingGoogleOAuthState(localStorage, "current", now)).toBeNull();
});

test("finishing an older attempt cannot clear a newer transaction", () => {
  start(localStorage, "earlier");
  start(localStorage, "current");
  expect(takeMatchingGoogleOAuthState(localStorage, "earlier", now)).toBeNull();
  expect(takeMatchingGoogleOAuthState(localStorage, "current", now)).not.toBeNull();
});

test("an expired matching transaction cannot be used", () => {
  start(localStorage, "old", now - 600001);
  expect(takeMatchingGoogleOAuthState(localStorage, "old", now)).toBeNull();
  expect(takeMatchingGoogleOAuthState(localStorage, "old", now - 1000)).toBeNull();
});
