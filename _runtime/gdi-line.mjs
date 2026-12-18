// Solid cosmetic GDI lines, in integer or 28.4 device coordinates.
export function rasterIntegerLine(x0,y0,x1,y1,width,height,plot) {
  const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;
  const xMajor=dx>dy,major=xMajor?dx:dy,minor=xMajor?dy:dx,bias=(xMajor?sy:sx)<0?1:0;
  const origin=xMajor?x0:y0,step=xMajor?sx:sy,extent=xMajor?width:height;
  const first=Math.max(0,step>0?-origin:origin-extent+1),last=Math.min(major,step>0?extent-origin:origin+1);
  if(first>=last)return;
  let error=2*minor-major;
  if(first) {
    // Advance the original Bresenham phase, without walking billions of offscreen Int32 coordinates.
    const progress=2n*BigInt(first)*BigInt(minor),span=2n*BigInt(major);
    const offset=Number((progress+BigInt(major-1+bias))/span);
    error+=Number(progress-BigInt(offset)*span);
    x0+=sx*(xMajor?first:offset);y0+=sy*(xMajor?offset:first);
  }
  // GDI excludes the endpoint and resolves half-pixel ties toward the upper/left pixel.
  for(let i=first;i<last;i++) {
    plot(x0,y0);
    if(error+bias>0) {
      if(xMajor)y0+=sy;else x0+=sx;
      error-=2*major;
    }
    error+=2*minor;
    if(xMajor)x0+=sx;else y0+=sy;
  }
}

// NT GDI uses grid-intersection quantization for fractional line endpoints.
export function rasterDeviceLine(a,b,width,height,plot) {
  if([...a,...b].every(Number.isInteger)) {
    rasterIntegerLine(...a,...b,width,height,plot);
    return;
  }
  const dx=b[0]-a[0],dy=b[1]-a[1];
  if(!dx&&!dy)return;
  const isX=Math.abs(dx)>=Math.abs(dy),axis=isX?0:1,perp=1-axis;
  const extent=isX?width:height,step=b[axis]>a[axis]?1:-1;
  const major=b[axis]-a[axis],minor=b[perp]-a[perp];
  const diagonal=Math.abs(dx)===Math.abs(dy),falling=diagonal&&dx*dy<0;
  const halfDiagonal=diagonal&&Math.abs((a[0]+(falling?a[1]:-a[1]))%1)===.5;
  const project=p=>{
    const whole=Math.floor(p[axis]),fraction=p[axis]-whole;
    const offset=Math.abs(p[perp]-Math.ceil(p[perp]-.5));
    // Half-grid diagonals touch consecutive pixel diamonds at their sides.
    // Windows chooses the neighboring column by the slope's sign, before
    // applying the usual endpoint rule to the other half of the grid.
    if(halfDiagonal&&!falling&&fraction>=.5)return whole+1;
    if(halfDiagonal&&falling&&fraction<=.5&&step>0)return whole;
    const next=step>0&&offset?fraction!==0&&fraction>=.5-offset:fraction>.5+offset;
    return whole+Number(next);
  };
  // Quantize the directed endpoints first, then sample the original
  // infinite line at each intervening major-axis grid crossing. Sampling
  // an intersection with the pixel diamond instead can leave a one-pixel
  // hole where a level chord hands off to a sloped chord.
  const start=project(a),end=project(b);
  const first=step>0?Math.max(0,start):Math.min(extent-1,start);
  const last=step>0?Math.min(extent,end):Math.max(-1,end);
  for(let i=first;step>0?i<last:i>last;i+=step) {
    const row=Math.ceil(a[perp]+(i-a[axis])*minor/major-.5);
    if(isX)plot(i,row);else plot(row,i);
  }
}
