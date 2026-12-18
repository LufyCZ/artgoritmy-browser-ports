const stride = [16**3*3,16**2*3,16*3,3];
const coordinateCount = 4*256, outputCount = 3*1024, latticeCount = 16**4*3;
export const windowsCmykGridURL = new URL('./windows-cmyk16.lut.gz', import.meta.url);
let gridPromise;

export async function decodeWindowsCmykGrid(compressed) {
  const decoded = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const packed = new DataView(await new Response(decoded).arrayBuffer());
  const count = coordinateCount + outputCount + latticeCount;
  if (packed.byteLength !== count*2) throw new Error('Invalid Windows CMYK samples');
  const words = Uint16Array.from({length: count}, (_, i) => packed.getUint16(i*2,true));
  return {
    curves: words.subarray(0,coordinateCount),
    output: words.subarray(coordinateCount,coordinateCount+outputCount),
    lattice: words.subarray(coordinateCount+outputCount),
  };
}

export function loadWindowsCmykGrid() {
  return gridPromise ??= fetch(windowsCmykGridURL).then(response => {
    if (!response.ok) throw new Error('Windows CMYK samples unavailable');
    return response.arrayBuffer();
  }).then(decodeWindowsCmykGrid).catch(error => {gridPromise=undefined;throw error;});
}

// x86 Windows ICM's combined default CMYK → sRGB transform. JPEG decode
// has already normalized Adobe CMYK and YCCK to straight ink amounts.
export function windowsCmykToRgba(samples,{curves,output,lattice}) {
  const rgba = new Uint8Array(samples.length);
  const fraction = new Uint16Array(4), order = [0,1,2,3];
  const descending = (a,b) => fraction[b]-fraction[a];
  for (let i=0; i<samples.length; i+=4) {
    let point=0;
    for (let axis=0; axis<4; ++axis) {
      const q=curves[axis*256+samples[i+axis]];
      point+=(q>>>12)*stride[axis];
      fraction[axis]=q&4095;
    }
    // A sort of the four fractions selects one of the 24 simplices.
    // The upper node of an axis at full ink has zero further weight.
    order.sort(descending);
    let r=0,g=0,b=0,edge=4096;
    for (let j=0; j<=4; ++j) {
      const axis=order[j], next=j<4 ? fraction[axis] : 0, weight=edge-next;
      r+=lattice[point]*weight; g+=lattice[point+1]*weight; b+=lattice[point+2]*weight;
      if (!next) break;
      point+=stride[axis];
      edge=next;
    }
    // Truncate the 12-bit weighted sum to a 10-bit index, then the
    // output table's 16-bit channel to eight bits. Neither stage rounds.
    rgba[i]=output[r>>>18]>>>8;
    rgba[i+1]=output[1024+(g>>>18)]>>>8;
    rgba[i+2]=output[2048+(b>>>18)]>>>8;
    rgba[i+3]=255;
  }
  return rgba;
}
