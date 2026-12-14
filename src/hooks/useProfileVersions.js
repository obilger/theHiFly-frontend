import { useEffect, useState } from "react";
import pkg from "../../package.json";
import { getNativeAppInfo, isNativeMobileApp } from "@/lib/nativeBridge";

export function useProfileVersions() {
  const isNative = isNativeMobileApp();
  const [nativeInfo, setNativeInfo] = useState(null);

  useEffect(() => {
    if (!isNative) return;
    let active = true;
    getNativeAppInfo().then((info) => {
      if (active) setNativeInfo(info);
    });
    return () => { active = false; };
  }, [isNative]);

  return { isNative, nativeInfo, webVersion: pkg.version };
}
