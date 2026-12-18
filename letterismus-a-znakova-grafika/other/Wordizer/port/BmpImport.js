import {readWindowsBmp} from '../../../../_runtime/gdip-bmp.mjs';

export {BmpZeroMaskError} from '../../../../_runtime/gdip-bmp.mjs';

export function importBmp(bytes) {
  return readWindowsBmp(bytes, {rejectZeroMasks: true});
}
