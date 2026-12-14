import {
  getNativeOfferings,
  purchaseNativePackage,
  restoreNativePurchases,
  syncNativeSubscriptionUser,
} from "./nativeBridge";

afterEach(() => {
  delete window.ReactNativeWebView;
  delete window.THEHIFLY_NATIVE_SUBSCRIPTIONS_V2;
});

test("older native wrappers receive no store or account messages", async () => {
  const postMessage = jest.fn();
  window.ReactNativeWebView = { postMessage };

  await expect(getNativeOfferings("account")).resolves.toMatchObject({ errorCode: "unsupported_runtime" });
  await expect(purchaseNativePackage("monthly", "account")).resolves.toMatchObject({ errorCode: "unsupported_runtime" });
  await expect(restoreNativePurchases("account")).resolves.toMatchObject({ errorCode: "unsupported_runtime" });
  expect(syncNativeSubscriptionUser(null)).toBeUndefined();
  expect(postMessage).not.toHaveBeenCalled();
});

test("sends account identity with every request and explicitly clears it on logout", async () => {
  window.THEHIFLY_NATIVE_SUBSCRIPTIONS_V2 = true;
  const messages = [];
  window.ReactNativeWebView = {
    postMessage: (data) => {
      const { actionId, type, payload } = JSON.parse(data);
      messages.push([type, payload]);
      window.__THEHIFLY_NATIVE_BRIDGE_CALLBACK({ actionId, success: true });
    },
  };

  await syncNativeSubscriptionUser("account");
  await getNativeOfferings("account");
  await purchaseNativePackage("annual", "account");
  await restoreNativePurchases("account");
  await syncNativeSubscriptionUser(null);

  expect(messages).toEqual([
    ["SYNC_NATIVE_SUBSCRIPTION_USER", { appUserId: "account" }],
    ["GET_NATIVE_OFFERINGS", { appUserId: "account" }],
    ["PURCHASE_NATIVE_PACKAGE", { planType: "annual", appUserId: "account" }],
    ["RESTORE_NATIVE_PURCHASES", { appUserId: "account" }],
    ["SYNC_NATIVE_SUBSCRIPTION_USER", { appUserId: null }],
  ]);
});
