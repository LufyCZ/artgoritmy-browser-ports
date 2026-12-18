// JavaFX software canvas textures are sampled as premultiplied bytes.
// A browser drawImage round trip converts those bytes to straight alpha.
const FIXED = 65536;
const fixed = x => Math.trunc(x * FIXED);
const interpolate = (a,b,f) => ((a<<16) + (b-a)*f + 32768) >> 16;

function sample(layer, index, across, down, fx, fy) {
    const top = interpolate(layer[index],layer[index+across],fx);
    const bottom = interpolate(layer[index+down],layer[index+down+across],fx);
    return interpolate(top,bottom,fy);
}
const div255 = n => (n * 257 + 257) >> 16;

export function rotationComponents(rotation) {
    const angle = rotation % 360 * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return [Math.abs(cos)<1e-15 ? 0 : cos, Math.abs(sin)<1e-15 ? 0 : sin];
}

export function paintRotatedTextures(target, bounds, width, height, rotation, layers) {
    const [cos,sin] = rotationComponents(rotation);
    const centerX = width/2, centerY = height/2;
    const left = centerX-cos*centerX+sin*centerY-bounds.x;
    const top = centerY-sin*centerX-cos*centerY-bounds.y;
    // Pisces quantizes the forward transform, then inverts it in binary32.
    // The final half-texel shift samples at the destination pixel center.
    const f = Math.fround;
    const a = f(fixed(cos)/FIXED), b = f(fixed(sin)/FIXED);
    const tx = f(fixed(left)/FIXED), ty = f(fixed(top)/FIXED);
    const d = f(f(a*a)+f(b*b));
    const c = fixed(f(a/d)), s = fixed(f(b/d));
    const u0 = fixed(f(f(f(-a*tx)-f(b*ty))/d)) + (c>>1) + (s>>1) - 32768;
    const v0 = fixed(f(f(f(b*tx)-f(a*ty))/d)) + (-s>>1) + (c>>1) - 32768;
    const xs = [left,left+cos*width,left-sin*height,left+cos*width-sin*height];
    const ys = [top,top+sin*width,top+cos*height,top+sin*width+cos*height];
    const minX = Math.fround(Math.min(...xs)), maxX = Math.fround(Math.max(...xs));
    const minY = Math.fround(Math.min(...ys)), maxY = Math.fround(Math.max(...ys));
    const firstX = fixed(minX), lastX = firstX + fixed(Math.fround(maxX-minX));
    const firstY = fixed(minY), lastY = firstY + fixed(Math.fround(maxY-minY));
    const x0 = Math.max(0,Math.floor(firstX/FIXED)), x1 = Math.min(bounds.width,Math.ceil(lastX/FIXED));
    const y0 = Math.max(0,Math.floor(firstY/FIXED)), y1 = Math.min(bounds.height,Math.ceil(lastY/FIXED));
    const coverage = (start,end,p) => Math.min(end,(p+1)*FIXED)-Math.max(start,p*FIXED);

    for (let y=y0; y<y1; y++) {
        const cy = coverage(firstY,lastY,y);
        let u = u0+c*x0+s*y, v = v0-s*x0+c*y;
        let dst = 4*(y*bounds.width+x0);
        for (let x=x0; x<x1; x++, dst+=4, u+=c, v-=s) {
            const col = u>>16, row = v>>16;
            if (col < -1 || col >= width || row < -1 || row >= height) continue;
            const i = 4*(Math.max(0,row)*width + Math.max(0,col));
            const across = col < width-1 ? 4 : 0, down = row < height-1 ? width*4 : 0;
            const fx = u&65535, fy = v&65535;
            // Keep the fractional edge of the destination bounding rectangle.
            const fraction = Math.floor(cy*coverage(firstX,lastX,x)/16777216);
            for (const layer of layers) {
                const alpha = sample(layer,i+3,across,down,fx,fy)*fraction >> 8;
                if (!alpha) continue;
                const inverse = 255-alpha;
                for (let k=0; k<3; k++) {
                    const value = sample(layer,i+k,across,down,fx,fy);
                    target[dst+k] = (value*fraction >> 8) + div255(inverse*target[dst+k]);
                }
            }
        }
    }
}
