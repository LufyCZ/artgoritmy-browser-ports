import { byteCast, DotNetError } from './Numeric.js';
import { angleOverPi } from './X87Math.js';
import { startWorkerRender } from './RenderWorkers.js';

function positionInInterval(value, start, end) {
  const span = end - start;
  // The x87 subtraction keeps finite spans beyond the binary64 range.
  // Scale both differences before division when JavaScript would overflow.
  if (Math.abs(span) === Infinity && Number.isFinite(start) && Number.isFinite(end))
    return (value / 2 - start / 2) / (end / 2 - start / 2);
  return (value - start) / span;
}

export class Renderer {
  Cancel() {
    if (!this.activeRender) return;
    this.activeRender.canceled = true;
    this.activeRender.workers?.cancel();
  }
  AverageColors(colors) {
    const sums = [0, 0, 0];
    for (const color of colors) for (let i = 0; i < 3; i++) sums[i] = (sums[i] + color[i]) | 0;
    return sums.map(sum => byteCast(Math.trunc(sum / colors.length)));
  }
  TransformXY(current, x, y) {
    switch (current.CoordinateSystem) {
      case 'Cartesian': return [current.DomainLeft + x * current.DomainWidth, current.DomainTop + y * current.DomainHeight];
      case 'Polar':
        x -= 0.5;
        y = y * this.aspectRatio - this.aspectRatio / 2;
        return [current.DomainLeft + Math.sqrt(x * x + y * y) * current.DomainWidth, current.DomainTop + (0.5 + angleOverPi(x, Math.abs(y))) * current.DomainHeight];
      case 'CircularInversion': {
        const a = x - 0.5, b = y * this.aspectRatio - this.aspectRatio / 2;
        const scale = this.circleRadSquared / (a * a + b * b);
        x = a * scale; y = b * scale;
        return [current.DomainLeft + (x + 0.5) * current.DomainWidth, current.DomainTop + (y + 0.5) * current.DomainHeight];
      }
      default: throw new DotNetError('InvalidOperationException', 'Invalid coordinate system.');
    }
  }
  GetColor(value, info) {
    value = positionInInterval(value, info.RangeStart, info.RangeEnd);
    const stops = info.GradientStops;
    if (value <= 0) return stops[0].Color;
    if (value >= 1) return stops[stops.length - 1].Color;
    let start = stops[0], end = stops[stops.length - 1];
    for (let i = 1; i < stops.length; i++) {
      if (stops[i].Value <= value) { start = stops[i]; continue; }
      end = stops[i]; break;
    }
    return this.Interpolate(start.Color, end.Color, positionInInterval(value, start.Value, end.Value));
  }
  Interpolate(start, end, value) {
    return [0, 1, 2].map(i => byteCast(start[i] * (1 - value) + end[i] * value));
  }
  * RenderColumns(info, quality, first, last, data) {
    this.aspectRatio = info.Height * 1.0 / info.Width;
    this.circleRadSquared = info.CircleRadius * info.CircleRadius;
    const xStep = 1.0 / info.Width, yStep = 1.0 / info.Height;
    const samples = quality * quality, smallXStep = xStep / quality, smallYStep = yStep / quality;
    const stride = last - first;
    for (let i = first; i < last; i++) {
      const colors = new Array(samples), x = i * xStep;
      let y = 0;
      for (let j = 0; j < info.Height; j++) {
        for (let k = 0; k < quality; k++) for (let l = 0; l < quality; l++) {
          const point = this.TransformXY(info, x + k * smallXStep, y + l * smallYStep);
          colors[k * quality + l] = this.GetColor(info.Expression.Evaluate(point[0], point[1]), info);
        }
        y += yStep;
        const color = this.AverageColors(colors), offset = (j * stride + i - first) * 3;
        data[offset] = color[2]; data[offset + 1] = color[1]; data[offset + 2] = color[0];
      }
      yield;
    }
  }
  async Render(info, quality = 1, progressChanged = null) {
    this.Cancel();
    this.aspectRatio = info.Height * 1.0 / info.Width;
    this.circleRadSquared = info.CircleRadius * info.CircleRadius;
    if (info.Width <= 0 || info.Height <= 0) throw new DotNetError('ArgumentOutOfRangeException', 'Value must be greater than zero.');
    const length = Math.imul(info.Height, info.Width);
    // The C# array length is an unchecked Int32 product; task faults surface through tt.Result.
    if (length < 0 || length !== info.Height * info.Width) throw new DotNetError('AggregateException', 'One or more errors occurred.');
    let data;
    try { data = new Uint8Array(length * 3); }
    catch { throw new DotNetError('AggregateException', 'One or more errors occurred.'); }
    const render = { canceled: false, workers: null };
    this.activeRender = render;
    const bitmap = { Width: info.Width, Height: info.Height, data };
    let finished = 0, lastNotification = 0;
    const report = count => {
      finished += count;
      if (progressChanged && finished - lastNotification > Math.trunc(info.Width / 100)) {
        lastNotification = finished;
        progressChanged(finished * 100.0 / info.Width);
      }
    };
    try {
      render.workers = progressChanged && startWorkerRender(info, quality, data, report);
      if (render.workers) {
        const rendered = await render.workers.result;
        if (render.canceled) return null;
        if (rendered) return bitmap;
      }

      // If worker startup failed after reporting some columns, keep the visible
      // progress monotonic when the serial fallback recomputes the whole image.
      finished = 0;
      let lastYield = performance.now();
      for (const _ of this.RenderColumns(info, quality, 0, info.Width, data)) {
        report(1);
        if (performance.now() - lastYield > 12) {
          await new Promise(resolve => setTimeout(resolve, 0)); lastYield = performance.now();
        }
        if (render.canceled) return null;
      }
      return bitmap;
    } finally {
      if (this.activeRender === render) this.activeRender = null;
    }
  }
}

export function rgbaPixels(bitmap) {
  const result = new Uint8ClampedArray(bitmap.Width * bitmap.Height * 4);
  for (let i = 0, j = 0; i < bitmap.data.length; i += 3, j += 4) {
    result[j] = bitmap.data[i + 2]; result[j + 1] = bitmap.data[i + 1]; result[j + 2] = bitmap.data[i]; result[j + 3] = 255;
  }
  return result;
}
