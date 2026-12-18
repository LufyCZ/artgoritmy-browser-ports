import encoded from './X87MathWasm.mjs';

const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
const math = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
const highPart = value => typeof value === 'number' ? value : value[0];
const lowPart = value => typeof value === 'number' ? 0 : value[1];
const circularLimit = 2 ** 63;
const result = high => {
  const low = math.low_part();
  return low === 0 ? high : [high, low];
};

function circular(value, wide, cosine) {
  const high = highPart(value);
  // FSIN and FCOS leave the finite operand in place when range reduction fails.
  if (Number.isFinite(high) && Math.abs(high) >= circularLimit) return wide ? value : high;
  if (high === 0 || !Number.isFinite(high))
    return cosine ? Math.cos(high) : Math.sin(high);
  const operation = cosine ? math.cosine : math.sine;
  const rounded = operation(high, lowPart(value));
  return wide ? result(rounded) : rounded;
}

export const sine = (value, wide = false) => circular(value, wide, false);
export const cosine = (value, wide = false) => circular(value, wide, true);

export function tangent(value, wide = false) {
  if (Math.abs(value) >= circularLimit) return NaN;
  if (value === 0 || Number.isNaN(value)) return value;
  const rounded = math.tangent(value);
  return wide ? result(rounded) : rounded;
}

function stableAngle(y, x) {
  const scale = Math.max(Math.abs(x), Math.abs(y));
  return scale >= 1e-200 && scale <= 1e200;
}

export function arctangent(y, x, wide = false) {
  if (Math.abs(y) === Infinity && Math.abs(x) === Infinity) return NaN;
  const estimate = Math.atan2(y, x);
  if (!stableAngle(y, x) || estimate === 0) return estimate;
  const rounded = math.arctangent(y, x, estimate);
  return wide ? result(rounded) : rounded;
}

export function unaryArctangent(value, wide = false) {
  if (wide && Math.abs(value) >= 2 ** 67) {
    // The limit rounds to the x87 significand of pi/2 before a caller spills it.
    const sign = Math.sign(value);
    return [sign * (Math.PI / 2), sign * 6.1257422745431e-17];
  }
  return arctangent(value, 1, wide);
}

export function angleOverPi(y, x) {
  const estimate = Math.atan2(y, x);
  return stableAngle(y, x) && estimate !== 0
    ? math.angle_over_pi(y, x, estimate) : estimate / Math.PI;
}

export function squareRoot(value) {
  // Scale positive finite operands by an even power of two so the
  // compensated product stays in range at both binary64 extremes.
  const scale = value < 2 ** -500 ? 2 ** 256 : value > 2 ** 500 ? 2 ** -256 : 1;
  const scaled = value * (scale * scale);
  return math.square_root(scaled, Math.sqrt(scaled)) / scale;
}

// JIT arithmetic spills the left child to binary64 before evaluating
// the right child. An x87 trig result can still be wide on the right.
function arithmetic(operation, left, right) {
  const high = highPart(right);
  if (Array.isArray(right) && Math.abs(left) >= 1e-280 && Math.abs(left) <= 1e280) {
    const extended = math.arithmetic(left, high, right[1], operation);
    if (Number.isFinite(extended)) return extended;
  }
  switch (operation) {
    case 0: return left + high;
    case 1: return left - high;
    case 2: return left * high;
    case 3: return left / high;
  }
}

export const add = (left, right) => arithmetic(0, left, right);
export const subtract = (left, right) => arithmetic(1, left, right);
export const multiply = (left, right) => arithmetic(2, left, right);
export const divide = (left, right) => arithmetic(3, left, right);
