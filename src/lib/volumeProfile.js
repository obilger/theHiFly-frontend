class VolumeProfileRenderer {
  constructor(source) {
    this._source = source;
  }

  draw(target) {
    const s = this._source;
    if (!s._chart || !s._series || !s._candles.length || !s._visible) return;
    const range = s._chart.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const from = Math.max(0, Math.floor(range.from));
    const to = Math.min(s._candles.length - 1, Math.ceil(range.to));
    if (to <= from) return;
    const profile = s._compute(from, to);
    if (!profile) return;

    target.useBitmapCoordinateSpace(({ context: ctx, bitmapSize, verticalPixelRatio: vr }) => {
      const { lo, step, up, down } = profile;
      const rows = up.length;
      let max = 0;
      let poc = 0;
      for (let b = 0; b < rows; b++) {
        const t = up[b] + down[b];
        if (t > max) {
          max = t;
          poc = b;
        }
      }
      if (!max) return;
      const maxW = bitmapSize.width * s._widthRatio;
      for (let b = 0; b < rows; b++) {
        const total = up[b] + down[b];
        if (!total) continue;
        const yTop = s._series.priceToCoordinate(lo + (b + 1) * step);
        const yBot = s._series.priceToCoordinate(lo + b * step);
        if (yTop == null || yBot == null) continue;
        const y = Math.round(yTop * vr);
        const h = Math.max(1, Math.round((yBot - yTop) * vr) - 1);
        const w = (total / max) * maxW;
        const wu = (up[b] / total) * w;
        const x0 = bitmapSize.width - w;
        const isPoc = s._poc && b === poc;
        ctx.fillStyle = isPoc ? "rgba(8,153,129,0.85)" : "rgba(8,153,129,0.45)";
        ctx.fillRect(x0, y, wu, h);
        ctx.fillStyle = isPoc ? "rgba(242,54,69,0.85)" : "rgba(242,54,69,0.45)";
        ctx.fillRect(x0 + wu, y, w - wu, h);
        if (isPoc) {
          ctx.fillStyle = "rgba(255,235,59,0.95)";
          ctx.fillRect(0, y + Math.floor(h / 2), bitmapSize.width, Math.max(1, Math.round(vr)));
        }
      }
    });
  }
}

class VolumeProfilePaneView {
  constructor(source) {
    this._renderer = new VolumeProfileRenderer(source);
  }
  zOrder() {
    return "bottom";
  }
  renderer() {
    return this._renderer;
  }
}

export class VolumeProfilePrimitive {
  constructor({ rows = 60, widthRatio = 0.3 } = {}) {
    this._rows = rows;
    this._widthRatio = widthRatio;
    this._candles = [];
    this._visible = true;
    this._poc = true;
    this._view = new VolumeProfilePaneView(this);
  }

  attached({ chart, series, requestUpdate }) {
    this._chart = chart;
    this._series = series;
    this._requestUpdate = requestUpdate;
    this._onRange = () => requestUpdate();
    chart.timeScale().subscribeVisibleLogicalRangeChange(this._onRange);
  }

  detached() {
    this._chart?.timeScale().unsubscribeVisibleLogicalRangeChange(this._onRange);
    this._chart = null;
    this._series = null;
  }

  setCandles(candles) {
    this._candles = candles;
    this._requestUpdate?.();
  }

  setOptions({ rows, widthRatio, poc }) {
    this._rows = rows ?? this._rows;
    this._widthRatio = widthRatio ?? this._widthRatio;
    this._poc = poc ?? this._poc;
    this._requestUpdate?.();
  }

  setVisible(v) {
    this._visible = v;
    this._requestUpdate?.();
  }

  updateAllViews() {}

  paneViews() {
    return [this._view];
  }

  _compute(from, to) {
    const c = this._candles;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = from; i <= to; i++) {
      if (c[i].low < lo) lo = c[i].low;
      if (c[i].high > hi) hi = c[i].high;
    }
    if (!(hi > lo)) return null;
    const rows = this._rows;
    const step = (hi - lo) / rows;
    const up = new Float64Array(rows);
    const down = new Float64Array(rows);
    for (let i = from; i <= to; i++) {
      const k = c[i];
      const b0 = Math.min(rows - 1, Math.floor((k.low - lo) / step));
      const b1 = Math.min(rows - 1, Math.floor((k.high - lo) / step));
      const share = (k.volume || 0) / (b1 - b0 + 1);
      const arr = k.close >= k.open ? up : down;
      for (let b = b0; b <= b1; b++) arr[b] += share;
    }
    return { lo, step, up, down };
  }
}
