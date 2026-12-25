jest.mock("@luxalgo/vela/plugin", () => ({
  registerWidgetAttachment: jest.fn(), registerWidgetAction: jest.fn(),
}), { virtual: true });
jest.mock("@luxalgo/vela/ui", () => ({ Dialog: jest.fn() }), { virtual: true });
jest.mock("./PineEditorPanel", () => ({ TEMPLATES: {emaRibbon:"demo",rsiStrategy:"demo",simpleSma:"demo"} }));
jest.mock("axios", () => ({ get: jest.fn() }));

import { registerWidgetAttachment } from "@luxalgo/vela/plugin";
import { Dialog } from "@luxalgo/vela/ui";
import axios from "axios";
import { setPineLibraryOwner } from "./pineLibraryOwner";
import "./PineScriptIndicatorPicker";

const attachment = registerWidgetAttachment.mock.calls.find(([a]) =>
  a.id === "tradingcharts.pinescript-indicator-picker")[0];

async function mountPicker(decision) {
  if (decision === undefined) delete window.__canUseMobilePine;
  else window.__canUseMobilePine = decision;
  const host = document.createElement("div");
  const body = document.createElement("div");
  host.appendChild(body);
  document.body.appendChild(host);
  Dialog.mockImplementation(opts => {
    opts.content(body);
    return {destroy: jest.fn(),show: jest.fn()};
  });
  const dispose = attachment.mount({
    host,
    chart: {
      availableNativeIndicators: jest.fn().mockResolvedValue([{supported:true,type:"sma",title:"Simple Moving Average"}]),
      indicators: () => [],
    },
    toast: jest.fn(),
  });
  // Wait for the asynchronous library/native catalog read to settle.
  await new Promise(resolve => setTimeout(resolve, 0));
  return {body, close:()=>{dispose();host.remove();}};
}

beforeEach(()=>{
  setPineLibraryOwner("fixture-owner");
  axios.get.mockReset().mockResolvedValue({data:{scripts:[]}});
});
afterEach(()=>{
  setPineLibraryOwner(null);
  delete window.__canUseMobilePine;
});

test.each([undefined,false])("denied or unpublished decision (%s) keeps built-ins and does not request script libraries", async decision=>{
  const picker=await mountPicker(decision);
  try {
    expect(picker.body.textContent).toContain("Built-in");
    expect(picker.body.textContent).toContain("Simple Moving Average");
    expect(picker.body.textContent).not.toContain("My scripts");
    expect(picker.body.textContent).not.toContain("Community scripts");
    expect(axios.get).not.toHaveBeenCalled();
  } finally {picker.close();}
});

test("explicitly allowed picker still accesses private and community libraries", async ()=>{
  const picker=await mountPicker(true);
  try {
    expect(picker.body.textContent).toContain("My scripts");
    expect(picker.body.textContent).toContain("Community scripts");
    expect(axios.get.mock.calls.map(([url])=>url)).toEqual([
      expect.stringContaining("/api/user/pinescripts"),
      expect.stringContaining("/api/user/community-pinescripts"),
    ]);
  } finally {picker.close();}
});
