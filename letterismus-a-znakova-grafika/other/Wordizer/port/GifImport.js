import { readWindowsGif } from '../../../../_runtime/gif/WindowsRaster.mjs';
import { encodeWindowsGifSource } from '../../../../_runtime/gif/WindowsEncode.mjs';

export function importGif(bytes) {
  const source = readWindowsGif(bytes);
  if (!source) return null;
  const {width,height,data} = source;
  return {width,height,data,originalFormat:encodeWindowsGifSource(bytes,source)};
}
