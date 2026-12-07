import { coalesceSections, createGuestDefaultState } from "./useWatchlist";

describe("useWatchlist helper functions & insertion logic", () => {
  test("guest defaults contain separate representative US, Asia and Europe lists", () => {
    const state = createGuestDefaultState();

    expect(state.activeId).toBe("us");
    expect(state.lists.map((list) => list.name)).toEqual([
      "US Markets",
      "Asia Markets",
      "Europe Markets",
    ]);
    expect(state.lists.map((list) => list.id)).toEqual(["us", "asia", "europe"]);
    expect(state.lists.every((list) => list.sections.length > 0)).toBe(true);
    expect(state.lists.find((list) => list.id === "us").sections[0].symbols).toContain("AAPL");
    expect(state.lists.find((list) => list.id === "asia").sections[0].symbols).toContain("7203.T");
    expect(state.lists.find((list) => list.id === "europe").sections[0].symbols).toContain("ASML.AS");
  });

  test("coalesceSections merges consecutive unsectioned blocks", () => {
    expect(coalesceSections([])).toEqual([]);
    expect(coalesceSections([{ title: "", symbols: ["USDEUR"] }, { title: "", symbols: ["MSTR"] }]))
      .toEqual([{ title: "", symbols: ["USDEUR", "MSTR"] }]);
    expect(coalesceSections([
      { title: "Forex", symbols: ["USDEUR"] },
      { title: "", symbols: ["MSTR"] },
      { title: "", symbols: ["AAPL"] },
      { title: "Crypto", symbols: ["BTC-USD"] },
    ])).toEqual([
      { title: "Forex", symbols: ["USDEUR"] },
      { title: "", symbols: ["MSTR", "AAPL"] },
      { title: "Crypto", symbols: ["BTC-USD"] },
    ]);
  });

  test("sequential symbol additions with targetSection preserves order and position", () => {
    // Simulate watchlist with initial sections
    let sections = [
      { title: "Crypto", symbols: ["BTC-USD", "ETH-USD"] },
      { title: "Stocks", symbols: ["AAPL", "MSFT", "NVDA"] },
    ];

    const addSymbolToSections = (symbol, targetSectionTitle, insertIndex) => {
      const secIdx = sections.findIndex((s) => s.title === targetSectionTitle);
      if (secIdx !== -1) {
        const sec = sections[secIdx];
        const symbols = [...sec.symbols];
        if (insertIndex != null && insertIndex >= 0 && insertIndex <= symbols.length) {
          symbols.splice(insertIndex, 0, symbol);
        } else {
          symbols.push(symbol);
        }
        const newSections = [...sections];
        newSections[secIdx] = { ...sec, symbols };
        sections = coalesceSections(newSections);
      } else {
        const lastIdx = sections.length - 1;
        const lastSec = sections[lastIdx];
        const newSections = [...sections];
        newSections[lastIdx] = { ...lastSec, symbols: [...lastSec.symbols, symbol] };
        sections = coalesceSections(newSections);
      }
    };

    // User right clicks AAPL (index 0) in "Stocks" and clicks "Add symbol" -> index 1
    let targetSection = { title: "Stocks", index: 1 };

    const simulateAddToWatchlist = (s) => {
      if (targetSection) {
        addSymbolToSections(s, targetSection.title, targetSection.index);
        targetSection = {
          ...targetSection,
          index: targetSection.index != null ? targetSection.index + 1 : undefined,
        };
      } else {
        addSymbolToSections(s);
      }
    };

    // Add first symbol: TSLA
    simulateAddToWatchlist("TSLA");
    expect(sections.find((s) => s.title === "Stocks").symbols).toEqual([
      "AAPL",
      "TSLA",
      "MSFT",
      "NVDA",
    ]);
    expect(targetSection.index).toBe(2);

    // Add second symbol: AMZN -> should be added right after TSLA, not at the end of the list
    simulateAddToWatchlist("AMZN");
    expect(sections.find((s) => s.title === "Stocks").symbols).toEqual([
      "AAPL",
      "TSLA",
      "AMZN",
      "MSFT",
      "NVDA",
    ]);
    expect(targetSection.index).toBe(3);

    // Add third symbol: GOOGL -> should be added right after AMZN
    simulateAddToWatchlist("GOOGL");
    expect(sections.find((s) => s.title === "Stocks").symbols).toEqual([
      "AAPL",
      "TSLA",
      "AMZN",
      "GOOGL",
      "MSFT",
      "NVDA",
    ]);

    // When search modal is closed, targetSection is reset to null
    targetSection = null;

    // Next addition from global '+' button adds at the end of the last section
    simulateAddToWatchlist("META");
    expect(sections.find((s) => s.title === "Stocks").symbols).toEqual([
      "AAPL",
      "TSLA",
      "AMZN",
      "GOOGL",
      "MSFT",
      "NVDA",
      "META",
    ]);
  });
});
