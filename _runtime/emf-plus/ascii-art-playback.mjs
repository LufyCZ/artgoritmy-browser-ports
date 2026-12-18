// System.Drawing.Bitmap replays raster EMF+ records into a GDI+ bitmap.
// The substitutions below adapt the pinned renderer's image sampling to
// that target. Match the original source exactly so upstream changes
// cannot silently drop a correction.
function replace(source,before,after) {
  const index=source.indexOf(before);
  if(index<0||source.indexOf(before,index+before.length)>=0)
    throw Error('EMF+ playback patch needs rebasing: '+before);
  return source.slice(0,index)+after+source.slice(index+before.length);
}

export function patchBitmapPlayback(path,source) {
  if(path.endsWith('emf-converter.ts'))return patchPlaybackSurface(source);
  if(path.endsWith('emf-types.ts'))return patchImageOffsetTypes(source);
  if(path.endsWith('emf-record-replay.ts'))return replace(source,
    'emfPlusState.nestingDepth = replayOptions.nestingDepth;',
    'emfPlusState.nestingDepth = replayOptions.nestingDepth;\n\temfPlusState.imagePixelOffset = replayOptions.plusImagePixelOffset;');
  if(path.endsWith('emf-plus-replay.ts'))return replace(source,
    'baseTransform: s.baseTransform,',
    'baseTransform: s.baseTransform,\n\t\timagePixelOffset: s.imagePixelOffset,');
  if(path.endsWith('emf-plus-exact-fill.ts'))return patchBitmapBrush(source);
  if(path.endsWith('emf-plus-text-image-handlers.ts')) {
    source=patchImageOffset(source);
    source=replace(source,
      'const srcX = view.getFloat32(dataOff + 8, true);\n\tconst srcY = view.getFloat32(dataOff + 12, true);',
      `// Half-offset playback shifts the source phase without moving the destination polygon.
	const halfPixelOffset = isHalfPixelOffset(rCtx.pixelOffsetMode ?? 0);
	const phase = halfPixelOffset && kernel !== 'nearest' ? 0.5 : 0;
	const srcX = view.getFloat32(dataOff + 8, true) - phase;
	const srcY = view.getFloat32(dataOff + 12, true) - phase;`);
    return replace(source,
      'halfPixelOffset: isHalfPixelOffset(rCtx.pixelOffsetMode ?? 0),',
      'halfPixelOffset,\n\t\tscaledBitmapPlayback: rCtx.imagePixelOffset !== undefined,');
  }
  source = `let bitmapPlaybackX86 = false;
export function setBitmapPlaybackX86(enabled: boolean): void {
	bitmapPlaybackX86 = enabled;
}

` + source;
  source=patchX86Bilinear(source);
  source=patchX86Bicubic(source);
  source=replace(source,
    '} else if (plainRotatedPass && spec.chainHalf && spec.pointsForm',
    `} else if (steppedInv && rasterCovered && spec.halfPixelOffset && spec.pointsForm && spec.worldPoints && spec.worldMatrix && kernel === 'bilinear' && !spec.wrap) {
		// Half-offset bilinear parallelograms use the same down-rounded span chain.
		const w = spec.worldMatrix;
		const src = [spec.srcX, spec.srcY, spec.srcW, spec.srcH];
		const shifted: Mat6 = [w[0], w[1], w[2], w[3], down32(w[4] - 0.5), down32(w[5] - 0.5)];
		const device = drawImagePointsDeviceMatrix(spec.worldPoints, src, shifted);
		exactInv = device && invertDown(device);
	} else if (plainRotatedPass && spec.chainHalf && spec.pointsForm`);
  source=replace(source,
    'if (scaleU === 1 && scaleV === 1 && !mirrorU && integral(m[4]) && integral(m[5])) {',
    'if (scaleU === 1 && scaleV === 1 && !mirrorU && !spec.halfPixelOffset && integral(m[4]) && integral(m[5])) {');
  source=replace(source,
    'const rowTaps = tapsFor(filterV, stepV, offsetV, spec.srcY',
    `// A unit draw at the half phase selects the next vertical bin.
	const unitHalfPhase = spec.halfPixelOffset && scaleU === 1 && scaleV === 1 && !mirrorU && dx === 0.5 && dy === 0.5;
	const rowTaps = tapsFor(filterV, stepV, offsetV + (unitHalfPhase ? 1 : 0), spec.srcY`);
  source=replace(source,
    'const du = Math.round(inv[0] * FIX16);',
    `// Shift the nearest sampling origin, leaving coverage and valid source rows untouched.
	const unit = m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1;
	const originShift = spec.halfPixelOffset ? (unit ? 1 : 0.5) : 0;
	// The x86 unit copy samples the first source row at the top edge of the span.
	const originShiftY = bitmapPlaybackX86 && unit ? o : originShift;
	const du = Math.round(inv[0] * FIX16);`);
  source=replace(source,
    'su = Math.round((inv[0] * px + inv[2] * py + inv[4]) * FIX16);',
    'su = Math.round((inv[0] * px + inv[2] * py + inv[4] - originShift) * FIX16);');
  return replace(source,
    'sv = Math.round((inv[1] * px + inv[3] * py + inv[5]) * FIX16);',
    'sv = Math.round((inv[1] * px + inv[3] * py + inv[5] - originShiftY) * FIX16);');
}

function patchPlaybackSurface(source) {
  source=replace(source,
    'export interface EmfConvertOptions {',
    `export interface EmfConvertOptions {
	rasterPlaybackSize?: readonly [number, number];
	plusBaseTransform?: [number, number, number, number, number, number];
	plusImagePixelOffset?: readonly [number, number];`);
  source=replace(source,
    'maxRecordsEmfPlus: opts.maxRecords,',
    `maxRecordsEmfPlus: opts.maxRecords,
					plusBaseTransform: opts.plusBaseTransform,
					plusImagePixelOffset: opts.plusImagePixelOffset,`);
  return replace(source,
    '\t\tconst setup = createCanvas(\n\t\t\tw,',
    `		const setup = opts.rasterPlaybackSize
			? createCanvas(...opts.rasterPlaybackSize, undefined, undefined, 1, opts.maxCanvasDimension)
			: createCanvas(
			w,`);
}

function patchImageOffsetTypes(source) {
  source=replace(source,
    'halfPixelOffset: boolean;',
    'halfPixelOffset: boolean;\n\tscaledBitmapPlayback?: boolean;');
  source=replace(source,
    'plusBaseTransform?: TransformMatrix;',
    'plusBaseTransform?: TransformMatrix;\n\tplusImagePixelOffset?: readonly [number, number];');
  for(const anchor of ['\n\t/** Pre-decoded Image objects (see', '\n\t/**\n\t * Pre-decoded Image objects keyed']) {
    source=replace(source,'baseTransform?: TransformMatrix;'+anchor,
      'baseTransform?: TransformMatrix;\n\timagePixelOffset?: readonly [number, number];'+anchor);
  }
  return source;
}

function patchImageOffset(source) {
  const start=source.indexOf('function imageResampleSpec(');
  const end=source.indexOf('/**\n * Fills an EMF+',start);
  const body=source.slice(start,end);
  const matrix='plusWorldMatrix(rCtx)';
  if(start<0||end<0||body.split(matrix).length!==6)throw Error('EMF+ image offset patch needs rebasing');
  const helper=`function imagePlaybackMatrix(rCtx: EmfPlusReplayCtx): TransformMatrix {
	const matrix = plusWorldMatrix(rCtx);
	if (rCtx.imagePixelOffset && isHalfPixelOffset(rCtx.pixelOffsetMode ?? 0)) {
		matrix[4] += rCtx.imagePixelOffset[0];
		matrix[5] += rCtx.imagePixelOffset[1];
	}
	return matrix;
}

`;
  return source.slice(0,start)+helper+body.replaceAll(matrix,'imagePlaybackMatrix(rCtx)')+source.slice(end);
}

function patchX86Bicubic(source) {
  source=replace(source,
    'const xLast = (snapsDown ? Math.ceil(rawLeftEdge + scaleU * spec.srcW - COVERAGE_NUDGE_X) : Math.ceil(right - COVERAGE_NUDGE_X)) - 1;',
    `// Resized x86 Bitmap playback places the far edges on a 1/512 device grid.
	// Compute them before snapping the sampling origin to the coarser grid.
	const x86Bicubic = bitmapPlaybackX86 && kernel === 'hq-bicubic' && !mirrorU && !spec.wrap;
	const scaledBicubic = x86Bicubic && spec.scaledBitmapPlayback && spec.halfPixelOffset;
	const quantizeHorizontal = x86Bicubic && !spec.scaledBitmapPlayback && spec.halfPixelOffset && scaleU >= 1;
	const quantizeVertical = x86Bicubic && scaleV >= 1;
	const weightUnit = 1 << 14;
	const lastPixel = (edge: number): number => Math.ceil(Math.round(edge * 512) / 512) - 1;
	const xLast = scaledBicubic ? lastPixel(rawLeftEdge + scaleU * spec.srcW) :
		(snapsDown ? Math.ceil(rawLeftEdge + scaleU * spec.srcW - COVERAGE_NUDGE_X) : Math.ceil(right - COVERAGE_NUDGE_X)) - 1;`);
  source=replace(source,
    'const yLast = (topSnapsDown ? Math.ceil(rawTop + m[3] * spec.srcH - COVERAGE_NUDGE_Y) : Math.ceil(bottom - COVERAGE_NUDGE_Y)) - 1;',
    `const yLast = scaledBicubic ? lastPixel(rawTop + scaleV * spec.srcH) :
		(topSnapsDown ? Math.ceil(rawTop + m[3] * spec.srcH - COVERAGE_NUDGE_Y) : Math.ceil(bottom - COVERAGE_NUDGE_Y)) - 1;`);
  source=replace(source,
    'const t = colTaps[i];',
    `const t = colTaps[i];
		let cumulative = 0;
		let previousEdge = 0;`);
  source=replace(source,
    'let tx = t.first + q;',
    `let weight = t.weights[q];
			// The x86 bitmap loader takes differences of the quantized
			// horizontal cumulative weights. Include taps outside the bitmap
			// in the cumulative sum before discarding their contributions.
			if (quantizeHorizontal) {
				cumulative += weight;
				const edge = Math.floor(cumulative * weightUnit);
				weight = (edge - previousEdge) / weightUnit;
				previousEdge = edge;
			}
			let tx = t.first + q;`);
  source=replace(source,
    'tapWeight.push(t.weights[q]);',
    'tapWeight.push(weight);');
  return replace(source,
    'weights.push(t.weights[q]);',
    `// The x86 vertical enlargement uses signed 14-bit
				// fractions. Keep the unnormalized weights in tap order.
				const weight = t.weights[q];
				weights.push(quantizeVertical ? Math.floor(weight * weightUnit) / weightUnit : weight);`);
}

function patchX86Bilinear(source) {
  source=replace(source,
    'const bicubicDu = Math.round(inv[0] * FIX16);',
    `// x86 uses eight-bit fractions and rounds the horizontal blend to bytes.
	// An integer-aligned unit draw without a half offset copies whole texels.
	const unitCopy = axisAligned && m[0] === 1 && m[3] === 1 &&
		!spec.halfPixelOffset && integral(m[4]) && integral(m[5]);
	const x86Bilinear = bitmapPlaybackX86 && kernel === 'bilinear' && !spec.wrap && !plainRotatedPass && !unitCopy;
	const quantizeBilinear = x86Bilinear ? (c: number) => Math.floor(c * 256) / 256 : bilinearGrid;
	// The x86 bilinear span converts the inverse to 16.16 before
	// applying it to device pixel centers. Use the unsnapped sampling
	// transform here. The coverage test uses the separate raster transform.
	const fixedPointBilinear = x86Bilinear && spec.pointsForm && m[0] > 0 && m[3] > 0;
	const samplingInv = fixedPointBilinear ? invert(spec.toDevice)?.map(c => Math.round(c * FIX16)) : null;
	const bicubicDu = Math.round(inv[0] * FIX16);`);
  source=replace(source,
    'const steppedInv = !plainRotatedPass &&',
    'const steppedInv = !samplingInv && !plainRotatedPass &&');
  source=replace(source,
    'bilinearGrid(runU[k - runBase] + chainPad), bilinearGrid(runV[k - runBase] + chainPad),\n\t\t\t\t\t\t\t\t\tpremultSource, out, (j * w + k) * 4, bilinearSample,',
    'quantizeBilinear(runU[k - runBase] + chainPad), quantizeBilinear(runV[k - runBase] + chainPad),\n\t\t\t\t\t\t\t\t\tpremultSource, out, (j * w + k) * 4, bilinearSample, x86Bilinear,');
  source=replace(source,
    'u = bilinearGrid(u);\n\t\t\t\tv = bilinearGrid(v);',
    `if (samplingInv) {
				u = (px * samplingInv[0] + py * samplingInv[2] + samplingInv[4]) / FIX16;
				v = (px * samplingInv[1] + py * samplingInv[3] + samplingInv[5]) / FIX16;
			}
			u = quantizeBilinear(u);
			v = quantizeBilinear(v);`);
  source=replace(source,
    'writeBilinear(rgba, width, height, u, v, premultSource, out, (j * w + i) * 4, bilinearSample);',
    'writeBilinear(rgba, width, height, u, v, premultSource, out, (j * w + i) * 4, bilinearSample, x86Bilinear);');
  source=replace(source,
    'sample: Float64Array,\n): void {\n\tif (u === Math.floor(u)',
    'sample: Float64Array,\n\troundLine: boolean,\n): void {\n\tif (u === Math.floor(u)');
  source=replace(source,
    'blendBilinear(rgba, width, height, u, v, premult, sample);',
    'blendBilinear(rgba, width, height, u, v, premult, sample, roundLine);');
  source=replace(source,
    'out: Float64Array,\n): Float64Array {\n\t// The taps are floor(c)',
    'out: Float64Array,\n\troundLine: boolean,\n): Float64Array {\n\t// The taps are floor(c)');
  source=replace(source,
    'u0, wu0, u1, wu1, wv0, premult, out);',
    'u0, wu0, u1, wu1, wv0, premult, out, roundLine);');
  source=replace(source,
    'u0, wu0, u1, wu1, wv1, premult, out);',
    'u0, wu0, u1, wu1, wv1, premult, out, roundLine);');
  source=replace(source,
    'out: Float64Array,\n): void {\n\tlet lr = 0;',
    'out: Float64Array,\n\troundLine: boolean,\n): void {\n\tlet lr = 0;');
  return replace(source,
    'la = Math.min(255, Math.max(0, la));\n\tout[0] += wo * Math.min(la, Math.max(0, lr));',
    `if (roundLine) {
		lr = Math.round(lr);
		lg = Math.round(lg);
		lb = Math.round(lb);
		la = Math.round(la);
	}
	la = Math.min(255, Math.max(0, la));
	out[0] += wo * Math.min(la, Math.max(0, lr));`);
}

function patchBitmapBrush(source) {
  source=replace(source,
    '/**\n * Composites a brush through a coverage mask the caller already computed',
    `/**
 * GDI+ shape coverage scales premultiplied color and alpha independently.
 * The Bitmap target stores straight ARGB after each draw, so a subsequent
 * draw reloads the destination through a straight-to-premultiplied round
 * trip. The software canvas stores premultiplied bytes between draws.
 */
function blendBitmapBrush(
	data: Uint8ClampedArray, dst: Uint8ClampedArray, coverage: Uint8ClampedArray,
): Uint8ClampedArray {
	const touched = new Uint8ClampedArray(coverage.length);
	for (let p = 0; p < coverage.length; p++) {
		const o = p * 4;
		const k = Math.round(coverage[p] * 32 / 255);
		const srcAlpha = data[o + 3];
		const a = Math.round(srcAlpha * k / 32);
		// Even a zero-alpha brush reloads and restores covered destination
		// pixels; only the pixels outside the brush coverage are untouched.
		if (!k) {
			data[o + 3] = 0;
			continue;
		}
		touched[p] = 255;
		const da = dst[o + 3];
		const inverse = (255 - a) / 255;
		const alpha = a + Math.round(da * inverse);
		for (let c = 0; c < 3; c++) {
			const srcPremult = Math.round(data[o + c] * srcAlpha / 255);
			const canvasPremult = Math.round(dst[o + c] * da / 255);
			const stored = da > 0 && da < 255 ? Math.round(unpremultiply(canvasPremult, da) * da / 255) : canvasPremult;
			const premult = Math.min(alpha, Math.round(srcPremult * k / 32) + Math.round(stored * inverse));
			// Supply straight bytes that round-trip to the premultiplied result
			// when written to the scratch canvas. Bitmap export converts them
			// to Windows straight bytes after all records have played.
			data[o + c] = alpha ? Math.round(premult * 255 / alpha) : 0;
		}
		data[o + 3] = alpha;
	}
	return touched;
}

/**
 * Composites a brush through a coverage mask the caller already computed`);
  source=replace(source,
    'with GDI+\'s own arithmetic ({@link gdiplusBlendPixels}) wherever the\n * destination is opaque. Returns `false` without canvas support.',
    'with the GDI+ Bitmap arithmetic ({@link blendBitmapBrush}). Returns `false` without canvas support.');
  const before=`// Pixels over a translucent destination (outside the metafile's frame) keep the Canvas blend, the rest are exact.
		gdiplusBlendPixels(data, dst, coverage);
		canvasPutImageData(out.ctx, createImageDataCompat(data, box.w, box.h), 0, 0);
		ctx.save();
		try {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.imageSmoothingEnabled = false;
			(ctx.drawImage as unknown as (img: unknown, x: number, y: number) => void).call(ctx, out.canvas, box.x, box.y);
		} finally {
			ctx.restore();
		}
		return true;`;
  return replace(source,before,`const touched = blendBitmapBrush(data, dst, coverage);
		return sourceCopyComposite(rCtx, box, data, touched);`);
}
