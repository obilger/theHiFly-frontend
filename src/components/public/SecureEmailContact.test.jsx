global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import SecureEmailContact from "@/components/public/SecureEmailContact";

const mockSupportEmail = "custom-support@thehifly.com";
const mockOpenMailClient = jest.fn();

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (key) => key,
  }),
  LanguageProvider: ({ children }) => <div>{children}</div>,
}), { virtual: true });

jest.mock("@/lib/emailObfuscation", () => {
  return {
    __esModule: true,
    fetchSupportEmail: () => Promise.resolve("custom-support@thehifly.com"),
    getCachedSupportEmail: () => "custom-support@thehifly.com",
    openMailClient: (...args) => mockOpenMailClient(...args),
  };
});

describe("SecureEmailContact Anti-Scraping with Dynamic Email", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    mockOpenMailClient.mockClear();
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

  test("does not expose dynamic email address in plain text or mailto href on initial render", async () => {
    await act(async () => {
      root.render(<SecureEmailContact subject="Test Subject" />);
    });

    // Initial render must not contain raw email or mailto href
    expect(container.innerHTML).not.toContain("custom-support@thehifly.com");
    expect(container.innerHTML).not.toContain("mailto:");

    const button = container.querySelector("button");
    expect(button).not.toBeNull();
  });

  test("reveals dynamic backend email and triggers mailto action upon user click", async () => {
    await act(async () => {
      root.render(<SecureEmailContact subject="Test Subject" />);
    });

    const button = container.querySelector("button");
    expect(button).not.toBeNull();

    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    // Dynamic email from backend should now be revealed dynamically in the DOM
    expect(container.textContent).toContain("custom-support@thehifly.com");
    expect(mockOpenMailClient).toHaveBeenCalledWith("custom-support@thehifly.com", "Test Subject");
  });
});
