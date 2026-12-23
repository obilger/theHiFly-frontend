import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MobileNewsSheet } from "./MobileNewsSheet";
import { LanguageProvider } from "@/i18n/LanguageContext";
import * as nativeBridge from "@/lib/nativeBridge";

global.IS_REACT_ACT_ENVIRONMENT = true;

// Mock Sheet components to render inline during tests
jest.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children, open }) => (open ? <div data-testid="mock-sheet">{children}</div> : null),
  SheetContent: ({ children, "data-testid": tid, "data-native-mobile-sheet": native, "data-native-mobile-theme": theme }) => (
    <div data-testid={tid} data-native-mobile-sheet={native} data-native-mobile-theme={theme}>{children}</div>
  ),
  SheetHeader: ({ children }) => <header>{children}</header>,
  SheetTitle: ({ children }) => <h3>{children}</h3>,
}));

describe("MobileNewsSheet Component", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    jest.clearAllMocks();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  const mockItem = {
    id: "news-123",
    title: "Bitcoin Surges Past Key Resistance Level",
    source: "CoinDesk",
    published_at: new Date(Date.now() - 3600000).toISOString(), // 1h ago
    summary: "Bitcoin traded higher today supported by institutional inflow and macro factors.",
    link: "https://example.com/crypto/bitcoin-surge",
    related_symbols: ["BTC-USD", "ETH-USD"],
  };

  test("does not render when item is null or open is false", () => {
    act(() => {
      root.render(
        <LanguageProvider>
          <MobileNewsSheet item={null} open={true} onOpenChange={() => {}} />
        </LanguageProvider>
      );
    });
    expect(container.querySelector('[data-testid="mock-sheet"]')).toBeNull();

    act(() => {
      root.render(
        <LanguageProvider>
          <MobileNewsSheet item={mockItem} open={false} onOpenChange={() => {}} />
        </LanguageProvider>
      );
    });
    expect(container.querySelector('[data-testid="mock-sheet"]')).toBeNull();
  });

  test("renders news title, source, summary, and related symbols", () => {
    act(() => {
      root.render(
        <LanguageProvider>
          <MobileNewsSheet item={mockItem} open={true} onOpenChange={() => {}} />
        </LanguageProvider>
      );
    });

    const sheet = container.querySelector('[data-testid="mobile-news-sheet"]');
    expect(sheet).not.toBeNull();
    expect(sheet.textContent).toContain("Bitcoin Surges Past Key Resistance Level");
    expect(sheet.textContent).toContain("CoinDesk");
    expect(sheet.textContent).toContain("Bitcoin traded higher today");
    expect(sheet.textContent).toContain("BTC-USD");
    expect(sheet.textContent).toContain("ETH-USD");
  });

  test("scopes native sheet styling to the app even when portaled", () => {
    const renderSheet = (nativeAppearance) => {
      act(() => {
        root.render(
          <LanguageProvider>
            <MobileNewsSheet item={mockItem} open onOpenChange={() => {}} nativeAppearance={nativeAppearance} theme="light" />
          </LanguageProvider>
        );
      });
      return container.querySelector('[data-testid="mobile-news-sheet"]');
    };

    const app = renderSheet(true);
    expect(app.getAttribute("data-native-mobile-sheet")).toBe("true");
    expect(app.getAttribute("data-native-mobile-theme")).toBe("light");
    expect(renderSheet(false).hasAttribute("data-native-mobile-sheet")).toBe(false);
  });

  test("clicking a related symbol invokes onSelectSymbol and closes sheet", () => {
    const handleSelectSymbol = jest.fn();
    const handleOpenChange = jest.fn();

    act(() => {
      root.render(
        <LanguageProvider>
          <MobileNewsSheet
            item={mockItem}
            open={true}
            onOpenChange={handleOpenChange}
            onSelectSymbol={handleSelectSymbol}
          />
        </LanguageProvider>
      );
    });

    const btcBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "BTC-USD"
    );
    expect(btcBtn).toBeDefined();

    act(() => {
      btcBtn.click();
    });

    expect(handleSelectSymbol).toHaveBeenCalledWith("BTC-USD");
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });

  test("clicking external browser button triggers openExternalUrl and closes sheet immediately", () => {
    const openSpy = jest.spyOn(nativeBridge, "openExternalUrl").mockImplementation(() => {});
    const handleOpenChange = jest.fn();

    act(() => {
      root.render(
        <LanguageProvider>
          <MobileNewsSheet item={mockItem} open={true} onOpenChange={handleOpenChange} />
        </LanguageProvider>
      );
    });

    const openBtn = container.querySelector('[data-testid="mobile-news-open-browser-btn"]');
    expect(openBtn).not.toBeNull();

    act(() => {
      openBtn.click();
    });

    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(openSpy).toHaveBeenCalledWith("https://example.com/crypto/bitcoin-surge");
    openSpy.mockRestore();
  });
});
