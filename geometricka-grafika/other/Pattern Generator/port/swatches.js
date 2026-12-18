import { SWING_SWATCHES } from '../../../../_runtime/swing-swatches.mjs';

// Preserve the flattened RGB form consumed by Pattern Generator.
export const swatches = SWING_SWATCHES.flatMap(hex =>
  [hex.slice(1,3),hex.slice(3,5),hex.slice(5,7)].map(channel=>parseInt(channel,16)));
