const RGB_MASK=0xffffff;

export function metafileMix(mode) {
  // The R2 values enumerate the four-bit truth table plus one. The
  // index for a given bit is (paintBit << 1) | destinationBit.
  const table=mode-1;
  if (mode===11) return (_p,d)=>d;
  return (p,d)=>(
    ((table&1)?~p&~d:0) |
    ((table&2)?~p&d:0) |
    ((table&4)?p&~d:0) |
    ((table&8)?p&d:0)
  )&RGB_MASK;
}
