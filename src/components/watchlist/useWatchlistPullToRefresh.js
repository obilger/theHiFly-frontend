import { useCallback, useEffect, useRef, useState } from "react";

const TRIGGER_DISTANCE = 72;
const SLOP = 8;

export function useWatchlistPullToRefresh(onRefresh, blocked) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const indicatorRef = useRef(null);
  const working = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    if (!onRefresh || blocked || working.current) return;
    working.current = true;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      working.current = false;
      setRefreshing(false);
    }
  }, [blocked, onRefresh]);

  useEffect(() => {
    const node = scrollRef.current;
    const content = contentRef.current;
    const indicator = indicatorRef.current;
    if (!onRefresh || blocked || !node || !content || !indicator) return undefined;
    let gesture = null;

    const draw = (distance, settling = false) => {
      const offset = Math.min(64, distance * 0.56);
      content.style.transitionDuration = settling ? "" : "0ms";
      content.style.transform = offset ? "translateY(" + offset + "px)" : "";
      indicator.style.height = offset ? offset + "px" : "";
      indicator.dataset.armed = String(distance >= TRIGGER_DISTANCE);
    };
    const reset = () => {
      gesture = null;
      draw(0, true);
    };
    const start = (event) => {
      if (working.current || event.touches.length !== 1 || node.scrollTop > 1 ||
        event.target.closest?.('button, input, select, textarea, a, [contenteditable="true"]')) {
        reset();
        return;
      }
      const touch = event.touches[0];
      gesture = { x: touch.clientX, y: touch.clientY, distance: 0, owned: false };
    };
    const move = (event) => {
      if (!gesture) return;
      if (event.touches.length !== 1 || node.scrollTop > 1 || !event.cancelable) {
        reset();
        return;
      }
      const touch = event.touches[0];
      const dx = Math.abs(touch.clientX - gesture.x);
      const dy = touch.clientY - gesture.y;

      if (!gesture.owned) {
        if (dx <= SLOP && Math.abs(dy) <= SLOP) return;
        if (dy <= 0 || dy < dx * 1.25) {
          reset();
          return;
        }
        gesture.owned = true;
      }
      event.preventDefault();
      gesture.distance = Math.max(0, dy);
      draw(gesture.distance);
    };
    const end = (event) => {
      const distance = gesture?.distance ?? 0;
      if (gesture?.owned && event.cancelable) event.preventDefault();
      reset();
      if (distance >= TRIGGER_DISTANCE && event.touches.length === 0) void refresh();
    };
    node.addEventListener("touchstart", start, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", end, { passive: false });
    node.addEventListener("touchcancel", reset, { passive: true });
    return () => {
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", end);
      node.removeEventListener("touchcancel", reset);
      reset();
    };
  }, [blocked, onRefresh, refresh]);

  return { scrollRef, contentRef, indicatorRef, refresh, refreshing };
}
