import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useWatchlistPullToRefresh } from "./useWatchlistPullToRefresh";
global.IS_REACT_ACT_ENVIRONMENT = true;

function Fixture({ handler, blocked }) {
  const { scrollRef, contentRef, indicatorRef, refreshing } = useWatchlistPullToRefresh(handler, blocked);
  return (
    <div ref={scrollRef} data-scroll aria-busy={refreshing}>
      <span ref={indicatorRef} />
      <div ref={contentRef}>Stocks</div>
    </div>
  );
}

describe("pull to refresh", () => {
  let root;
  let container;
  let handler;
  let pane;
  const touch = (x, y) => ({ clientX: x, clientY: y });

  function setup(callback = handler, blocked = false) {
    act(() => root.render(<Fixture handler={callback} blocked={blocked} />));
    pane = container.querySelector("[data-scroll]");
  }

  function send(type, touches) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "touches", { value: touches });
    act(() => pane.dispatchEvent(event));
    return event.defaultPrevented;
  }

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    handler = jest.fn().mockResolvedValue(undefined);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  test("moves the rows elastically and makes one refresh on release even while a second pull is attempted", async () => {
    let done;
    handler.mockReturnValue(new Promise((resolve) => { done = resolve; }));
    setup();
    const hint = pane.firstElementChild;
    send("touchstart", [touch(100, 160)]);
    expect(send("touchmove", [touch(104, 213)])).toBe(true);
    expect(hint.dataset.armed).toBe("false");
    expect(Number.parseFloat(hint.style.height)).toBeCloseTo(29.68);
    expect(send("touchmove", [touch(104, 260)])).toBe(true);
    expect(hint.dataset.armed).toBe("true");
    expect(Number.parseFloat(hint.style.height)).toBeCloseTo(56);
    expect(Number.parseFloat(pane.lastElementChild.style.transform.slice(11))).toBeCloseTo(56);
    expect(handler).not.toHaveBeenCalled();
    send("touchend", []);
    expect(pane.lastElementChild.style.transform).toBe("");
    expect(hint.style.height).toBe("");
    expect(hint.dataset.armed).toBe("false");
    expect(handler).toHaveBeenCalledTimes(1);
    expect(pane.getAttribute("aria-busy")).toBe("true");
    send("touchstart", [touch(100, 160)]);
    send("touchmove", [touch(100, 260)]);
    send("touchend", []);
    expect(handler).toHaveBeenCalledTimes(1);
    await act(async () => done());
    expect(pane.getAttribute("aria-busy")).toBe("false");
  });

  test("does not claim scrolling below the top, horizontal swipes, pinches, short pulls or cancelled gestures", () => {
    setup();
    pane.scrollTop = 90;
    send("touchstart", [touch(100, 160)]);
    expect(send("touchmove", [touch(100, 280)])).toBe(false);
    send("touchend", []);
    pane.scrollTop = 0;
    send("touchstart", [touch(100, 160)]);
    expect(send("touchmove", [touch(220, 165)])).toBe(false);
    expect(send("touchmove", [touch(220, 310)])).toBe(false);
    send("touchend", []);
    send("touchstart", [touch(100, 160)]);
    send("touchmove", [touch(100, 200)]);
    send("touchend", []);
    send("touchstart", [touch(100, 160), touch(200, 190)]);
    expect(send("touchmove", [touch(100, 290), touch(200, 230)])).toBe(false);
    send("touchend", []);
    send("touchstart", [touch(100, 160)]);
    send("touchmove", [touch(100, 270)]);
    send("touchcancel", []);
    send("touchend", []);
    expect(handler).not.toHaveBeenCalled();
  });

  test("does not claim touch during a drag or contextual action", () => {
    setup(handler, true);
    send("touchstart", [touch(100, 160)]);
    expect(send("touchmove", [touch(100, 260)])).toBe(false);
    send("touchend", []);
    expect(handler).not.toHaveBeenCalled();
  });
});
