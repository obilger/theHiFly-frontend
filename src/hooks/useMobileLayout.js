import { useState, useEffect } from "react";

const MOBILE_SHORT_EDGE = 768;

// A short desktop browser window must not be mistaken for a mobile device.
// Keep the short-edge fallback for touch devices (e.g. tablets in landscape).
export function shouldUseMobileLayout(width, height, maxTouchPoints = 0) {
  const shortEdge = Math.min(width, height);
  return width < MOBILE_SHORT_EDGE || (maxTouchPoints > 0 && shortEdge < MOBILE_SHORT_EDGE);
}

function getLayout() {
  if (typeof window === "undefined") {
    return { isMobile: false, isLandscape: false, isMobilePortrait: false, isMobileLandscape: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isMobile = shouldUseMobileLayout(width, height, window.navigator?.maxTouchPoints || 0);
  const isLandscape = width > height;
  return {
    isMobile,
    isLandscape,
    isMobilePortrait: isMobile && !isLandscape,
    isMobileLandscape: isMobile && isLandscape,
    width,
    height,
  };
}

export function useMobileLayout() {
  const [layout, setLayout] = useState(getLayout);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => setLayout(getLayout());

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  return layout;
}

export default useMobileLayout;
