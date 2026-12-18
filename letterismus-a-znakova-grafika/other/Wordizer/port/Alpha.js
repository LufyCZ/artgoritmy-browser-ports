// GDI+ draws into premultiplied bytes, then uses a truncated 16-bit
// reciprocal to read them back into its straight ARGB bitmap.
export const premultiply = (value, alpha) => Math.floor((value * alpha + 127) / 255);
export const reciprocalAlpha = alpha => alpha ? Math.floor(255 * 65536 / alpha) : 0;
export const straight = (value, reciprocal) => (value * reciprocal) >>> 16;
