import React, { useState, useMemo } from "react";
import { Search, Globe2, ChevronRight, AlertCircle } from "lucide-react";
import { useTranslation } from "@/i18n/LanguageContext";

const RAW_EVENTS = [
  { id: 1, title: "US Non-Farm Payrolls", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 4, time: "12:30", actual: "254K", forecast: "140K", previous: "159K", category: "Employment", description: "Measures the change in the number of employed people during the previous month, excluding the farming industry." },
  { id: 2, title: "US Unemployment Rate", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 4, time: "12:30", actual: "4.1%", forecast: "4.2%", previous: "4.2%", category: "Employment", description: "Measures the percentage of the total work force that is unemployed and actively seeking employment." },
  { id: 3, title: "US CPI Inflation (MoM)", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 2, time: "12:30", actual: "0.2%", forecast: "0.2%", previous: "0.2%", category: "Inflation", description: "Measures the change in the price of goods and services purchased by consumers." },
  { id: 4, title: "US CPI Inflation (YoY)", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 2, time: "12:30", actual: "2.4%", forecast: "2.3%", previous: "2.5%", category: "Inflation", description: "Annualized change in consumer price index measuring price stability." },
  { id: 5, title: "Fed Interest Rate Decision (FOMC)", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 3, time: "18:00", actual: "4.75%", forecast: "4.75%", previous: "5.00%", category: "Central Banks", description: "Federal Open Market Committee benchmark interest rate decision." },
  { id: 6, title: "FOMC Press Conference", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "high", dayOffset: 3, time: "18:30", actual: "", forecast: "", previous: "", category: "Central Banks", description: "Federal Reserve Chair speech detailing economic outlook and monetary stance." },
  { id: 7, title: "US ISM Manufacturing PMI", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "medium", dayOffset: 0, time: "14:00", actual: "47.2", forecast: "47.5", previous: "46.8", category: "Economic Activity", description: "Survey of purchasing managers assessing business condition metrics." },
  { id: 8, title: "US ISM Services PMI", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "medium", dayOffset: 1, time: "14:00", actual: "54.9", forecast: "51.7", previous: "51.5", category: "Economic Activity", description: "Assesses business condition performance across service sectors." },
  { id: 9, title: "US Initial Jobless Claims", country: "US", countryFlag: "🇺🇸", currency: "USD", impact: "medium", dayOffset: 3, time: "12:30", actual: "225K", forecast: "221K", previous: "219K", category: "Employment", description: "First-time applications for unemployment benefits." },
  { id: 10, title: "ECB Interest Rate Decision", country: "EU", countryFlag: "🇪🇺", currency: "EUR", impact: "high", dayOffset: 3, time: "12:15", actual: "3.25%", forecast: "3.25%", previous: "3.50%", category: "Central Banks", description: "European Central Bank deposit facility benchmark rate announcement." },
  { id: 11, title: "ECB Press Conference", country: "EU", countryFlag: "🇪🇺", currency: "EUR", impact: "high", dayOffset: 3, time: "12:45", actual: "", forecast: "", previous: "", category: "Central Banks", description: "ECB President statement regarding inflation and policy." },
  { id: 12, title: "Eurozone CPI Inflation (YoY)", country: "EU", countryFlag: "🇪🇺", currency: "EUR", impact: "high", dayOffset: 1, time: "09:00", actual: "1.7%", forecast: "1.8%", previous: "2.2%", category: "Inflation", description: "Headline consumer price inflation index for the Eurozone area." },
  { id: 13, title: "German Manufacturing PMI", country: "EU", countryFlag: "🇩🇪", currency: "EUR", impact: "medium", dayOffset: 0, time: "07:55", actual: "40.6", forecast: "40.3", previous: "42.4", category: "Economic Activity", description: "Activity index of German manufacturing production." },
  { id: 14, title: "Bank of England (BoE) Rate Decision", country: "GB", countryFlag: "🇬🇧", currency: "GBP", impact: "high", dayOffset: 3, time: "11:00", actual: "5.00%", forecast: "4.75%", previous: "5.00%", category: "Central Banks", description: "Monetary Policy Committee rate decision." },
  { id: 15, title: "UK GDP (MoM)", country: "GB", countryFlag: "🇬🇧", currency: "GBP", impact: "medium", dayOffset: 2, time: "06:00", actual: "0.2%", forecast: "0.2%", previous: "0.0%", category: "Economic Activity", description: "Gross Domestic Product monthly estimate." },
  { id: 16, title: "Bank of Japan (BoJ) Rate Decision", country: "JP", countryFlag: "🇯🇵", currency: "JPY", impact: "high", dayOffset: 4, time: "03:00", actual: "0.25%", forecast: "0.25%", previous: "0.25%", category: "Central Banks", description: "Policy balance rate decision by the Bank of Japan." },
];

function getDynamicCalendarEvents() {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);

  return RAW_EVENTS.map((evt) => {
    const eventDate = new Date(monday);
    eventDate.setDate(monday.getDate() + evt.dayOffset);
    const yyyy = eventDate.getFullYear();
    const mm = String(eventDate.getMonth() + 1).padStart(2, "0");
    const dd = String(eventDate.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    return { ...evt, date: dateStr };
  });
}

export const CalendarPanel = ({ fontSize = "14", mobileBottomNavClearance = false }) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [timeframeFilter, setTimeframeFilter] = useState("this_week");
  const [impactFilter, setImpactFilter] = useState("all");
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [selectedEventId, setSelectedEventId] = useState(null);

  const dynamicEvents = useMemo(() => getDynamicCalendarEvents(), []);

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    const mondayStr = monday.toISOString().split("T")[0];

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const sundayStr = sunday.toISOString().split("T")[0];

    return dynamicEvents.filter((evt) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = evt.title.toLowerCase().includes(q);
        const matchCountry = evt.currency.toLowerCase().includes(q);
        const matchCat = evt.category.toLowerCase().includes(q);
        if (!matchTitle && !matchCountry && !matchCat) return false;
      }

      if (timeframeFilter === "today") {
        if (evt.date !== todayStr) return false;
      } else if (timeframeFilter === "this_week") {
        if (evt.date < mondayStr || evt.date > sundayStr) return false;
      }

      if (impactFilter === "high") {
        if (evt.impact !== "high") return false;
      } else if (impactFilter === "medium") {
        if (evt.impact !== "high" && evt.impact !== "medium") return false;
      }

      if (currencyFilter !== "all") {
        if (evt.currency !== currencyFilter) return false;
      }

      return true;
    }).sort((a, b) => {
      const dtA = `${a.date}T${a.time}`;
      const dtB = `${b.date}T${b.time}`;
      return dtA.localeCompare(dtB);
    });
  }, [search, timeframeFilter, impactFilter, currencyFilter, dynamicEvents]);

  return (
    <div className="flex flex-col h-full bg-background text-foreground text-xs select-none" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 12 }}>
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between shrink-0 bg-card/55 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-[#2962ff]" />
          <h2 className="font-semibold text-sm text-foreground">{t("calendar.title")}</h2>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded bg-[#2962ff]/20 text-[#2962ff] font-medium">
          {t("calendar.eventsCount", { count: filteredEvents.length })}
        </span>
      </div>

      {/* Control Bar: Search & Timeframe Filter */}
      <div className="p-2 border-b border-border space-y-2 shrink-0 bg-card">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("calendar.searchPlaceholder")}
            className="w-full bg-background border border-border rounded pl-8 pr-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2962ff]"
          />
        </div>

        {/* Timeframe Filter Buttons */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
          {[
            { id: "all", label: t("calendar.filterAll") },
            { id: "today", label: t("calendar.filterToday") },
            { id: "this_week", label: t("calendar.filterThisWeek") },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTimeframeFilter(tab.id)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors shrink-0 ${
                timeframeFilter === tab.id
                  ? "bg-[#2962ff] text-white"
                  : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Impact & Currency Filters */}
        <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/50">
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground">{t("calendar.impact")}</span>
            <select
              value={impactFilter}
              onChange={(e) => setImpactFilter(e.target.value)}
              className="bg-background border border-border rounded px-1.5 py-0.5 text-[10px] text-foreground focus:outline-none focus:border-[#2962ff]"
            >
              <option value="all">{t("calendar.impactAll")}</option>
              <option value="high">{t("calendar.impactHigh")}</option>
              <option value="medium">{t("calendar.impactMedium")}</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground">{t("calendar.currency")}</span>
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="bg-background border border-border rounded px-1.5 py-0.5 text-[10px] text-foreground focus:outline-none focus:border-[#2962ff]"
            >
              <option value="all">{t("calendar.currencyAll")}</option>
              <option value="USD">USD 🇺🇸</option>
              <option value="EUR">EUR 🇪🇺</option>
              <option value="GBP">GBP 🇬🇧</option>
              <option value="JPY">JPY 🇯🇵</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events List */}
      <div className={`flex-1 overflow-y-auto tv-scroll p-2 space-y-2 ${mobileBottomNavClearance ? "pb-[calc(132px+env(safe-area-inset-bottom,0px))]" : ""}`}>
        {filteredEvents.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
            <AlertCircle className="w-6 h-6 opacity-40" />
            <p>{t("calendar.noEvents")}</p>
          </div>
        ) : (
          filteredEvents.map((evt) => {
            const isSelected = selectedEventId === evt.id;
            return (
              <div
                key={evt.id}
                onClick={() => setSelectedEventId(isSelected ? null : evt.id)}
                className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#2962ff]/10 border-[#2962ff]/50"
                    : "bg-card border-border hover:border-border/80"
                }`}
              >
                {/* Event Top Meta */}
                <div className="flex items-center justify-between mb-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[#2962ff] font-semibold">{evt.time}</span>
                    <span className="text-muted-foreground">{evt.date}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span title={evt.currency}>{evt.countryFlag} {evt.currency}</span>
                    {evt.impact === "high" && (
                      <span className="inline-block w-2 h-2 rounded-full bg-[#f23645]" title={t("calendar.impactHighAria")} />
                    )}
                    {evt.impact === "medium" && (
                      <span className="inline-block w-2 h-2 rounded-full bg-[#ff9800]" title={t("calendar.impactMediumAria")} />
                    )}
                    {evt.impact === "low" && (
                      <span className="inline-block w-2 h-2 rounded-full bg-[#089981]" title={t("calendar.impactLowAria")} />
                    )}
                  </div>
                </div>

                {/* Title */}
                <div className="font-medium text-foreground text-xs mb-2 flex items-start justify-between gap-1">
                  <span>{evt.title}</span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform ${isSelected ? "rotate-90 text-[#2962ff]" : ""}`} />
                </div>

                {/* Macro Stats Grid */}
                <div className="grid grid-cols-3 gap-1 bg-card/60 p-1.5 rounded border border-border/50 text-[11px]">
                  <div>
                    <div className="text-muted-foreground">{t("calendar.actual")}</div>
                    <div className={`font-mono font-semibold ${evt.actual ? "text-[#089981]" : "text-muted-foreground"}`}>
                      {evt.actual || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">{t("calendar.forecast")}</div>
                    <div className="font-mono text-foreground font-medium">{evt.forecast || "—"}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">{t("calendar.previous")}</div>
                    <div className="font-mono text-foreground">{evt.previous || "—"}</div>
                  </div>
                </div>

                {/* Expanded Details */}
                {isSelected && (
                  <div className="mt-2 pt-2 border-t border-border text-[11px] text-muted-foreground space-y-1">
                    <div>
                      <span className="text-foreground font-medium">{t("calendar.category")} </span>
                      <span>{evt.category}</span>
                    </div>
                    <p className="leading-snug">{evt.description}</p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default CalendarPanel;
