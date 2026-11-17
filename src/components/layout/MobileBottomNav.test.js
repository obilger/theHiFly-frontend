import { translations } from "../../i18n/translations";
import React from "react";
import ReactDOMServer from "react-dom/server";
import { MobileBottomNav } from "./MobileBottomNav";
import { LanguageProvider } from "../../i18n/LanguageContext";

describe("MobileBottomNav tab configuration & order", () => {
  test("renders 6 tabs in exact order: Watchlist, Chart, News, Calendar, Alerts, Account", () => {
    const html = ReactDOMServer.renderToStaticMarkup(
      <LanguageProvider>
        <MobileBottomNav activeTab="watchlist" onSelectTab={() => {}} alertsBadgeCount={2} />
      </LanguageProvider>
    );

    expect(html).toContain("Watchlist");
    expect(html).toContain("Chart");
    expect(html).toContain("News");
    expect(html).toContain("Calendar");
    expect(html).toContain("Alerts");
    expect(html).toContain("Account");

    // Check order in rendered DOM markup: Watchlist < Chart < News < Calendar < Alerts < Account
    const watchlistPos = html.indexOf("Watchlist");
    const chartPos = html.indexOf("Chart");
    const newsPos = html.indexOf("News");
    const calendarPos = html.indexOf("Calendar");
    const alertsPos = html.indexOf("Alerts");
    const accountPos = html.indexOf("Account");

    expect(watchlistPos).toBeGreaterThan(-1);
    expect(chartPos).toBeGreaterThan(-1);
    expect(newsPos).toBeGreaterThan(-1);
    expect(calendarPos).toBeGreaterThan(-1);
    expect(alertsPos).toBeGreaterThan(-1);
    expect(accountPos).toBeGreaterThan(-1);

    expect(watchlistPos).toBeLessThan(chartPos);
    expect(chartPos).toBeLessThan(newsPos);
    expect(newsPos).toBeLessThan(calendarPos);
    expect(calendarPos).toBeLessThan(alertsPos);
    expect(alertsPos).toBeLessThan(accountPos);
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
