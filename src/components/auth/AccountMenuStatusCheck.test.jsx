global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountMenu } from "./AccountMenu";
import { MobileAccountContent, MobileAccountSheet } from "../layout/MobileAccountSheet";

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { email: "test@example.com", name: "Test User", user_id: "user-123" },
    logout: jest.fn(),
    updateProfile: jest.fn(),
  }),
  formatApiError: (err) => err,
}));

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (key) => key,
    lang: "en",
    setLang: jest.fn(),
  }),
}));

// Mock DropdownMenu to capture and invoke onOpenChange
let capturedDropdownOnOpenChange = null;
jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children, onOpenChange }) => {
    capturedDropdownOnOpenChange = onOpenChange;
    return <div data-testid="dropdown-menu-mock">{children}</div>;
  },
  DropdownMenuTrigger: ({ children }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }) => <div data-testid="dropdown-content-mock">{children}</div>,
  DropdownMenuItem: ({ children, ...props }) => <div {...props}>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
}));

// Mock Sheet to render content directly in test
jest.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children, open }) => <div data-testid="sheet-mock" data-open={open}>{children}</div>,
  SheetContent: ({ children }) => <div data-testid="sheet-content-mock">{children}</div>,
  SheetHeader: ({ children }) => <div>{children}</div>,
  SheetTitle: ({ children }) => <div>{children}</div>,
}));

describe("Automatic Subscription Status Verification in Account profile", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    capturedDropdownOnOpenChange = null;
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

  test("AccountMenu invokes onCheckStatus with silent: true when dropdown opens", async () => {
    const mockCheckStatus = jest.fn();
    await act(async () => {
      root.render(<AccountMenu onCheckStatus={mockCheckStatus} />);
    });

    expect(capturedDropdownOnOpenChange).toBeDefined();

    act(() => {
      capturedDropdownOnOpenChange(true);
    });

    expect(mockCheckStatus).toHaveBeenCalledTimes(1);
    expect(mockCheckStatus).toHaveBeenCalledWith({ silent: true, minInterval: 5000 });

    // Closing does not trigger check
    act(() => {
      capturedDropdownOnOpenChange(false);
    });
    expect(mockCheckStatus).toHaveBeenCalledTimes(1);
  });

  test("MobileAccountContent invokes onCheckStatus with silent: true upon mounting", async () => {
    const mockCheckStatus = jest.fn();
    await act(async () => {
      root.render(<MobileAccountContent onCheckStatus={mockCheckStatus} />);
    });

    expect(mockCheckStatus).toHaveBeenCalledTimes(1);
    expect(mockCheckStatus).toHaveBeenCalledWith({ silent: true, minInterval: 5000 });
  });

  test("MobileAccountSheet invokes onCheckStatus when opened", async () => {
    const mockCheckStatus = jest.fn();
    await act(async () => {
      root.render(<MobileAccountSheet open={true} onOpenChange={() => {}} onCheckStatus={mockCheckStatus} />);
    });

    expect(mockCheckStatus).toHaveBeenCalledTimes(1);
    expect(mockCheckStatus).toHaveBeenCalledWith({ silent: true, minInterval: 5000 });
  });
});
