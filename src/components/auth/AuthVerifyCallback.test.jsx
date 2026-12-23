global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";

const mockNavigate = jest.fn();
let mockSearch = "";

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: "/auth/verify", search: mockSearch }),
  useNavigate: () => mockNavigate,
}));

jest.mock("axios");

import { AuthVerifyCallback } from "./AuthVerifyCallback";

describe("AuthVerifyCallback component", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = "";
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  test("redirects to /chart?verified=invalid if no token in search query", async () => {
    mockSearch = "";
    await act(async () => {
      root.render(<AuthVerifyCallback />);
    });

    expect(mockNavigate).toHaveBeenCalledWith("/chart?verified=invalid", { replace: true });
  });

  test("calls backend API with token and navigates to /chart?verified=1 on ok response", async () => {
    mockSearch = "?token=valid-token-123";
    axios.get.mockResolvedValueOnce({
      data: { status: "ok", message: "Email verified successfully." },
      headers: {},
    });

    await act(async () => {
      root.render(<AuthVerifyCallback />);
    });

    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining("/api/auth/verify-email?token=valid-token-123"),
      expect.objectContaining({ headers: { Accept: "application/json" } })
    );
    expect(mockNavigate).toHaveBeenCalledWith("/chart?verified=1", { replace: true });
  });

  test("navigates to /chart?verified=expired on expired response", async () => {
    mockSearch = "?token=expired-token-123";
    axios.get.mockResolvedValueOnce({
      data: { status: "expired" },
      headers: {},
    });

    await act(async () => {
      root.render(<AuthVerifyCallback />);
    });

    expect(mockNavigate).toHaveBeenCalledWith("/chart?verified=expired", { replace: true });
  });

  test("does not claim success when a 200 response has no verification status", async () => {
    mockSearch = "?token=unexpected-response";
    axios.get.mockResolvedValueOnce({ data: "<html>Not the auth API</html>", headers: {} });

    await act(async () => root.render(<AuthVerifyCallback />));

    expect(mockNavigate).toHaveBeenCalledWith("/chart?verified=invalid", { replace: true });
  });

  test("navigates to /chart?verified=invalid on error", async () => {
    mockSearch = "?token=invalid-token-123";
    axios.get.mockRejectedValueOnce(new Error("Network Error"));

    await act(async () => {
      root.render(<AuthVerifyCallback />);
    });

    expect(mockNavigate).toHaveBeenCalledWith("/chart?verified=invalid", { replace: true });
  });
});
