import {jpegHeaderSegments} from '../../../../_runtime/libjpeg/header.mjs';

const ICC = [73, 67, 67, 95, 80, 82, 79, 70, 73, 76, 69, 0]; // ICC_PROFILE\0

const invalid = reason => { throw new Error('javax.imageio.IIOException: Invalid icc profile: ' + reason); };

export function jpegProfile(bytes) {
 let count = 0, length = 0;
 const chunks = new Map();
 for (const [marker, segment] of jpegHeaderSegments(bytes)) {
  if (marker !== 0xe2 || segment.length < 14 || !ICC.every((b, i) => segment[i] === b)) continue;
  const number = segment[12], total = segment[13];
  if (count && total !== count) invalid('inconsistent num_markers fields');
  count = total;
  if (number > count) invalid('bad sequence number');
  if (chunks.has(number)) invalid('duplicate sequence numbers');
  const chunk = segment.subarray(14);
  chunks.set(number, chunk);
  length += chunk.length;
 }
 if (!count) return null;
 if (chunks.size !== count) invalid('invalid number of icc markers');
 // The native reader also accepts profiles numbered from zero.
 const first = chunks.has(0) ? 0 : 1;
 for (let i = first; i < first + count; i++) if (!chunks.has(i)) invalid('missing sequence number');
 if (!length) invalid('found only empty markers');
 if (length < 128) return null;
 const profile = new Uint8Array(length);
 let offset = 0;
 for (let i = first; i < first + count; i++) {
  const chunk = chunks.get(i);
  profile.set(chunk, offset);
  offset += chunk.length;
 }
 return profile;
}
