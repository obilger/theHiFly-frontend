import { translations } from "../../i18n/translations";
import React from "react";
import ReactDOMServer from "react-dom/server";
import { MobileBottomNav } from "./MobileBottomNav";
import { LanguageProvider } from "../../i18n/LanguageContext";

describe("MobileBottomNav tab configuration & order", () => {
  test("renders exactly five tabs in order: Watchlist, Chart, News, Calendar, Alerts", () => {
    const html = ReactDOMServer.renderToStaticMarkup(
      <LanguageProvider>
        <MobileBottomNav activeTab="watchlist" onSelectTab={() => {}} alertsBadgeCount={2} />
      </LanguageProvider>
    );

    const container = document.createElement("div");
    container.innerHTML = html;
    const tabs = Array.from(container.querySelectorAll("nav button"));
    expect(tabs.map((tab) => tab.lastElementChild.textContent)).toEqual([
      "Watchlist", "Chart", "News", "Calendar", "Alerts",
    ]);
  });

  test("marks one current page only in the native design", () => {
    function currentPages(nativeAppearance) {
      const container = document.createElement("div");
      container.innerHTML = ReactDOMServer.renderToStaticMarkup(
        <LanguageProvider>
          <MobileBottomNav activeTab="news" nativeAppearance={nativeAppearance} onSelectTab={() => {}} />
        </LanguageProvider>
      );
      return [...container.querySelectorAll('button[aria-current="page"]')]
        .map((button) => button.lastElementChild.textContent);
    }

    expect(currentPages(true)).toEqual(["News"]);
    expect(currentPages(false)).toEqual([]);
  });

  test("French translations have navWatchlist, navNews, and navCalendar appropriately localized", () => {
    expect(translations.fr.chart.navWatchlist).toBe("Watchlist");
    expect(translations.fr.chart.navChart).toBe("Graphique");
    expect(translations.fr.chart.navNews).toBe("Actualités");
    expect(translations.fr.chart.navCalendar).toBe("Calendrier");
    expect(translations.en.chart.navWatchlist).toBe("Watchlist");
    expect(translations.en.chart.navChart).toBe("Chart");
    expect(translations.en.chart.navNews).toBe("News");
    expect(translations.en.chart.navCalendar).toBe("Calendar");
  });
});
