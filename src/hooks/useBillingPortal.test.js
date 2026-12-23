import axios from "axios";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Purchases } from "@revenuecat/purchases-js";
import { authenticatedPortalUrl, useBillingPortal } from "./useBillingPortal";

jest.mock("axios");
jest.mock("@revenuecat/purchases-js", () => ({ Purchases: { getSharedInstance: jest.fn() } }));
global.IS_REACT_ACT_ENVIRONMENT = true;
const link = "https://billing.revenuecat.com/app123/sub456?token=fixture.test";
const signal = new AbortController().signal;

test("requests a fresh link for each click with only the session guard", async () => {
  axios.post.mockResolvedValue({ data: { management_url: link } });
  for (let i = 0; i < 2; i++) expect(await authenticatedPortalUrl("A", signal)).toBe(link);
  expect(axios.post).toHaveBeenCalledTimes(2);
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/web\/portal$/),
    { expected_user_id: "A" }, { signal, timeout: 15000 });
});

test.each([null, "http://billing.revenuecat.com/app123/sub456?token=x",
  link.replace(".com/", ".com.example.org/"), link.split("?")[0],
  link.replace("billing.", "user@billing.")])("rejects malformed links %#", async management_url => {
  axios.post.mockResolvedValueOnce({ data: { management_url } });
  expect(await authenticatedPortalUrl("A", signal)).toBeNull();
});

test.each([401, 403, 409])("blocks fallback for session or ownership errors %i", async status => {
  const error = { response: { status } };
  axios.post.mockRejectedValueOnce(error);
  await expect(authenticatedPortalUrl("A", signal)).rejects.toBe(error);
});

test("allows SDK fallback on provider failure", async () => {
  axios.post.mockRejectedValueOnce({ response: { status: 503 } });
  expect(await authenticatedPortalUrl("A", signal)).toBeNull();
});

test.each(["direct", "fallback", "account change"])("portal navigation: %s", async mode => {
  jest.clearAllMocks();
  const navigate = jest.fn();
  const root = createRoot(document.createElement("div"));
  let hook, finish;
  function Harness({ id }) {
    hook = useBillingPortal(id, navigate);
    return null;
  }
  const legacy = "https://api.revenuecat.com/rcbilling/v1/customerportal/example/portal";
  Purchases.getSharedInstance.mockReturnValue({
    getAppUserId: () => "A", getCustomerInfo: async () => ({ managementURL: legacy }),
  });
  axios.post.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  act(() => root.render(<Harness id="A" />));
  act(() => { hook.open(); hook.open(); });
  expect(axios.post).toHaveBeenCalledTimes(1);
  if (mode === "account change") act(() => root.render(<Harness id="B" />));
  await act(async () => finish({ data: { management_url: mode === "fallback" ? null : link } }));
  if (mode === "account change") {
    expect(navigate).not.toHaveBeenCalled();
    expect(hook.state).toBe("idle");
  } else {
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(mode === "direct" ? link : legacy);
  }
  if (mode !== "fallback") expect(Purchases.getSharedInstance).not.toHaveBeenCalled();
  act(() => root.unmount());
});
