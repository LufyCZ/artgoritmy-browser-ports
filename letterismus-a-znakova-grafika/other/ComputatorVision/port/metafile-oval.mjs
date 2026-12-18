import { deviceBezierChords } from '../../../../_runtime/gdi-cubic.mjs';

const kappa = 4 * (Math.sqrt(2) - 1) / 3;
export function ovalContour(l,t,r,b,diameterX,diameterY,project) {
  // The GDI curve builder works in integral sixteenths. Its first and
  // last half-radius endpoints can land on opposite sides of a tie.
  [l,t,r,b] = [l,t,r,b].map(n=>n*16);
  const elliptical = diameterX === undefined;
  // For a projected contour these are still logical coordinates.
  // The projection snaps them after applying the full device transform.
  const exact = n=>n;
  const down=project?exact:Math.floor, up=project?exact:Math.ceil, nearest=project?exact:Math.round;
  let xl,xr,yt,yb,ytRight,cl,cr,ct,cb;
  if (elliptical) {
    const mx = (l+r)/2, my = (t+b)/2;
    xl = down(mx);
    xr = up(mx);
    yt = down(my);
    yb = ytRight = up(my);
    cl = down(mx-(r-l)/2*kappa);
    cr = up(mx+(r-l)/2*kappa);
    const dy = down(down((b-t)/2)*kappa);
    ct = down(my-dy);
    cb = up(my+dy);
  } else {
    const rx = up(Math.min(r-l,Math.abs(diameterX)*16)/2);
    const ry = Math.min(down((b-t)/2),nearest(Math.abs(diameterY)*8));
    xl = l+rx;
    xr = r-rx;
    yt = ytRight = t+ry;
    yb = b-ry;
    cl = xl-up(rx*kappa);
    cr = xr+up(rx*kappa);
    ct = yt-down(ry*kappa);
    cb = yb+down(ry*kappa);
  }
  const point = (x,y) => project ? project(x/16,y/16) : [x/16,y/16];
  const p = [point(r,ytRight)];
  const line = (x,y) => {
    [x,y] = point(x,y);
    if (p.at(-1)[0] !== x || p.at(-1)[1] !== y) p.push([x,y]);
  };
  const bend = (x1,y1,x2,y2,x3,y3) => {
    const points = deviceBezierChords([...p.at(-1),...point(x1,y1),...point(x2,y2),...point(x3,y3)]);
    for (let i=1;i<points.length;i++) p.push(points[i]);
  };
  bend(r,ct,cr,t,elliptical?xl:xr,t);
  if (!elliptical) line(xl,t);
  bend(cl,t,l,ct,l,yt);
  if (!elliptical) line(l,yb);
  bend(l,cb,cl,b,elliptical?xr:xl,b);
  if (!elliptical) line(xr,b);
  bend(cr,b,r,cb,r,yb);
  return p;
}
