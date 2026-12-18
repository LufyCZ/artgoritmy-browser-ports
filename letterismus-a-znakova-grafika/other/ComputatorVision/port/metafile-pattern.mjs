const mod = (value, period) => ((value%period)+period)%period;
const hatchPixels = [
  (x,y)=>y===3,
  x=>x===4,
  (x,y)=>x===y,
  (x,y)=>x+y===7,
  (x,y)=>x===4 || y===3,
  (x,y)=>x===y || x+y===7,
];

export function vclPatternOffset(width,height) {
  // The original FormResize centers TImage in its group box. A TImage
  // shifts the viewport but keeps the brush anchored to the parent DC.
  // Reference client extents are 266×275 before adjusting for the image.
  return [Math.floor(Math.max(266-width,30)/2),Math.floor(Math.max(275-height,30)/2)];
}

export function patternSampler(pattern,[ox,oy],[left,top],foreground,background,textColor,opaqueColor) {
  if (!pattern) return null;
  const dx=left-ox, dy=top-oy;
  if (pattern.tile) {
    const {width,height,pixels}=pattern.tile;
    const index=(x,y)=>mod(y+dy,height)*width+mod(x+dx,width);
    return pattern.mono
      ? (x,y)=>pixels[index(x,y)]?opaqueColor:textColor
      : (x,y)=>pixels[index(x,y)]&0xffffff;
  }
  const hatch=hatchPixels[pattern.hatch];
  return (x,y)=>hatch((x+dx)&7,(y+dy)&7)?foreground:background;
}
