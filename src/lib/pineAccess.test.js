import { canUsePineScript, isPinePickerAllowed } from "./pineAccess";
import { shouldUseMobileLayout } from "../hooks/useMobileLayout";

describe("Pine access is independent of native viewport width", () => {
  test.each([
    ["iPhone portrait", true, 402, 874, 5, false],
    ["iPhone landscape", true, 874, 402, 5, false],
    ["iPad portrait", true, 1032, 1376, 5, false],
    ["iPad landscape", true, 1376, 1032, 5, false],
    ["Android tablet", true, 1280, 800, 5, false],
    ["wide touch web", false, 1032, 1376, 5, true],
    ["desktop browser", false, 1440, 900, 0, true],
    ["narrow browser", false, 390, 844, 0, false],
  ])("%s", (_label, nativeMobile, width, height, touches, expected) => {
    const isMobile = shouldUseMobileLayout(width, height, touches);
    expect(canUsePineScript({ nativeMobile, isMobile, config: {mobile_pinescript_enabled: false}, user: {allow_mobile_pinescript: false} })).toBe(expected);
  });

  test.each([false, true])("global and account grants survive layout %s", isMobile => {
    expect(canUsePineScript({nativeMobile:true,isMobile,config:{mobile_pinescript_enabled:true},user:null})).toBe(true);
    expect(canUsePineScript({nativeMobile:true,isMobile,config:{mobile_pinescript_enabled:false},user:{allow_mobile_pinescript:true}})).toBe(true);
    expect(canUsePineScript({nativeMobile:true,isMobile,config:{mobile_pinescript_enabled:false},user:{allow_mobile_pinescript:false}})).toBe(false);
  });

  test("missing or malformed grants never enable native Pine", () => {
    expect(canUsePineScript({nativeMobile:true,isMobile:false})).toBe(false);
    expect(canUsePineScript({nativeMobile:true,isMobile:false,config:{mobile_pinescript_enabled:"false"},user:{allow_mobile_pinescript:1}})).toBe(false);
  });

  test("picker denies missing, malformed and revoked decisions", () => {
    expect(isPinePickerAllowed()).toBe(false);
    expect(isPinePickerAllowed({})).toBe(false);
    expect(isPinePickerAllowed({__canUseMobilePine:"true"})).toBe(false);
    expect(isPinePickerAllowed({__canUseMobilePine:true})).toBe(true);
    expect(isPinePickerAllowed({__canUseMobilePine:false})).toBe(false);
  });
});
