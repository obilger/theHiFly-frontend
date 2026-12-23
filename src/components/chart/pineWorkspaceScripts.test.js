import { addPineScriptIfMissing, appendPineWorkspaceScript, NEW_PANE_PINE_SCRIPT } from "./pineWorkspaceScripts";

const first = { id: "first", title: "My indicator", code: NEW_PANE_PINE_SCRIPT };
const second = { id: "second", title: first.title, code: first.code.replace("plot(close)", "plot(open)") };

test("adds a different script with the same display title without replacing the first", () => {
  const prior = [first];
  expect(appendPineWorkspaceScript(prior, second)).toEqual([first, second]);
  expect(prior).toEqual([first]);
});

test("adding unchanged code or a blank draft keeps the existing ledger", () => {
  const prior = [first];
  expect(appendPineWorkspaceScript(prior, { ...second, code: first.code + "\n" })).toBe(prior);
  expect(appendPineWorkspaceScript(prior, { code: "  " })).toBe(prior);
});

test("one saved indicator restored by Vela and one new script produce only two indicators", () => {
  const handles = [{ source: first.code }];
  const chart = { indicators: () => handles, addIndicator: jest.fn(source => handles.push({ source })) };
  expect(addPineScriptIfMissing(chart, first.code)).toBe(false);
  expect(addPineScriptIfMissing(chart, second.code)).toBe(true);
  expect(addPineScriptIfMissing(chart, second.code)).toBe(false);
  expect(chart.addIndicator).toHaveBeenCalledTimes(1);
  expect(handles.map(item => item.source)).toEqual([first.code, second.code]);
});
