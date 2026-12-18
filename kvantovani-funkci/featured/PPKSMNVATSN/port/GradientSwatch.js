const f32 = Math.fround;
const stopEpsilon = 10 * 2 ** -23;
const coincident = (a, b) => a === b || Math.abs(f32(f32(a - b) / (b || 1))) < stopEpsilon;

function interpolate(left, right, at) {
  const weight = f32(f32(at - left.offset) / f32(right.offset - left.offset));
  const rest = f32(1 - weight);
  return left.color.map((channel, i) => f32(f32(channel * rest) + f32(right.color[i] * weight)));
}

function edgeColors(stops, offset) {
  let first = stops.findIndex(stop => stop.offset >= offset || coincident(stop.offset, offset));
  if (first < 0) first = stops.length;
  if (first < stops.length && coincident(stops[first].offset, offset)) {
    let last = first;
    while (last + 1 < stops.length && coincident(stops[last + 1].offset, offset)) last++;
    return [stops[first].color, stops[last].color];
  }
  const color = first === 0 ? stops[0].color : first === stops.length ? stops.at(-1).color
    : interpolate(stops[first - 1], stops[first], offset);
  return [color, color];
}

function pack(color) {
  // WPF's clamp also turns the NaN from a negative infinite stop into white.
  return color.map(channel => Math.floor(f32(f32((Number.isNaN(channel) ? 1 : Math.min(1, Math.max(0, channel))) * 255) + .5)));
}

function texture(stops, span) {
  const count = Math.min(1024, 2 ** Math.ceil(Math.log2(Math.floor(span) + 2))) - 2;
  const [outsideStart, insideStart] = edgeColors(stops, 0);
  const [insideEnd, outsideEnd] = edgeColors(stops, 1);
  const clipped = [{ offset: 0, color: insideStart }];
  for (const stop of stops) {
    if (stop.offset <= 0 || stop.offset >= 1 || coincident(stop.offset, 0) || coincident(stop.offset, 1)) continue;
    const previous = clipped.at(-1);
    clipped.push(coincident(previous.offset, stop.offset) ? { offset: previous.offset, color: stop.color } : stop);
  }
  clipped.push({ offset: 1, color: insideEnd });

  const texels = [pack(outsideStart)];
  const step = f32(1 / count);
  let segment = 0;
  for (let i = 0; i < count; i++) {
    const lo = f32(i * step), hi = f32((i + 1) * step);
    while (clipped[segment + 1].offset <= lo && segment + 2 < clipped.length) segment++;
    const left = clipped[segment], right = clipped[segment + 1];
    if (Math.floor(f32(right.offset * count)) > i) {
      texels.push(pack(interpolate(left, right, f32(lo + f32(step * .5)))));
      continue;
    }
    // A texel crossed by a stop stores the average of its intersecting segments.
    const sum = [0, 0, 0];
    for (let j = segment; j + 1 < clipped.length && clipped[j].offset < hi; j++) {
      const start = f32(Math.max(lo, clipped[j].offset));
      const end = f32(Math.min(hi, clipped[j + 1].offset));
      const length = f32(end - start);
      if (length <= 0 || coincident(length, 0)) continue;
      const color = interpolate(clipped[j], clipped[j + 1], f32(start + f32(length * .5)));
      const weight = f32(length * count);
      for (let c = 0; c < 3; c++) sum[c] = f32(sum[c] + f32(color[c] * weight));
    }
    texels.push(pack(sum));
  }
  texels.push(pack(outsideEnd));
  return texels;
}

export function gradientPixels(stops, width, scale = 1, origin = 0) {
  const row = new Uint8ClampedArray(width * 4);
  const brushStops = stops.map(({ Value, Color }) => ({ offset: f32(Value), color: Color.slice(0, 3).map(byte => f32(byte / 255)) }));
  if (brushStops.length === 1 || !brushStops.some(stop => Number.isFinite(stop.offset)) ||
      brushStops.some(stop => Number.isNaN(stop.offset))) {
    const color = brushStops.length === 1 ? stops[0].Color : [255, 255, 255];
    for (let x = 0; x < width; x++) row.set([color[0], color[1], color[2], 255], x * 4);
    return row;
  }

  brushStops.sort((a, b) => a.offset - b.offset);
  // A one-unit WPF stroke centers on the shape boundary. The brush spans
  // one more unit than the visible interior between the two painted edges.
  const span = width + scale;
  const texels = texture(brushStops, span);
  // WPF's software sampler rounds the texture transform to 16.16 before
  // scanning the row and uses the high eight bits of the fractional weight.
  const multiplier = f32((texels.length - 2) / f32(span * span));
  const slope = f32(span * multiplier);
  const brushStart = f32((origin + scale * .5) * span);
  const translation = f32(1 - f32(brushStart * multiplier));
  const offset = f32(f32(translation + f32(slope * .5)) - .5);
  const step = Math.round(slope * 65536);
  let position = Math.round(origin + scale) * step + Math.round(offset * 65536);
  const end = (texels.length - 1) * 65536;
  for (let x = 0; x < width; x++) {
    const sample = Math.min(end, Math.max(0, position));
    const index = sample >> 16;
    const weight = (sample >> 8) & 255;
    const left = texels[index], right = texels[Math.min(index + 1, texels.length - 1)];
    for (let channel = 0; channel < 3; channel++) {
      row[x * 4 + channel] = (left[channel] * (256 - weight) + right[channel] * weight + 128) >> 8;
    }
    row[x * 4 + 3] = 255;
    position += step;
  }
  return row;
}

export function gradientSwatch(element) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gradient-pixels';
  canvas.setAttribute('aria-hidden', 'true');
  element.append(canvas);
  const dialog = element.closest('dialog');
  let stops = [];
  function paint() {
    const scale = window.devicePixelRatio || 1;
    const width = Math.round(canvas.getBoundingClientRect().width * scale);
    if (width < 1) return;
    const origin = Math.round((element.getBoundingClientRect().left -
      (dialog?.getBoundingClientRect().left ?? 0)) * scale);
    canvas.width = width;
    canvas.height = 1;
    canvas.getContext('2d').putImageData(new ImageData(gradientPixels(stops, width, scale, origin), width, 1), 0, 0);
  }
  new ResizeObserver(paint).observe(element);
  window.addEventListener('resize', paint);
  return value => { stops = value; paint(); };
}
