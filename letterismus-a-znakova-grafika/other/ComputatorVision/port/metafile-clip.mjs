import { paintPolygonFill } from './metafile-poly.mjs';

function combine(previous, next, rule) {
  for (let i = 0; i < next.length; i++) {
    const old = previous ? previous[i] : 1, bit = next[i];
    next[i] = rule === 1 ? old & bit : rule === 2 ? old | bit :
      rule === 3 ? old ^ bit : old & (1 ^ bit);
  }
  return next;
}

export function metafileClipper(target) {
  const {width,height} = target;
  let region = null;
  function leaf(node, dx, dy) {
    const pixels = new Uint8Array(width * height);
    if (node.points) {
      const points = dx || dy ? node.points.map(group => group.map(([x,y]) => [x+dx,y+dy])) : node.points;
      paintPolygonFill({width,height,pixels}, points, 1, node.winding);
    } else {
      for (const [ax,ay,bx,by] of node.boxes) {
        const lo = Math.max(0, Math.min(ax,bx)+dx), hi = Math.min(width, Math.max(ax,bx)+dx);
        const start = Math.max(0, Math.min(ay,by)+dy), end = Math.min(height, Math.max(ay,by)+dy);
        if (lo < hi) for (let y = start; y < end; y++) pixels.fill(1, y * width + lo, y * width + hi);
      }
    }
    return pixels;
  }
  function render(node) {
    // Keep device-space geometry as well as a clipped bitmap. An offset may
    // bring offscreen portions of a clip back into the destination.
    const work = [{node,dx:0,dy:0}], masks = [];
    while (work.length) {
      const {node,dx,dy,rule} = work.pop();
      if (rule) {
        const next = masks.pop();
        masks.push(combine(masks.pop(), next, rule));
      } else if (!node) masks.push(undefined);
      else if (node.shift) {
        work.push({node:node.region,dx:dx+node.shift[0],dy:dy+node.shift[1]});
      } else if (node.rule) {
        work.push({rule:node.rule}, {node:node.next,dx,dy}, {node:node.previous,dx,dy});
      } else masks.push(leaf(node,dx,dy));
    }
    return masks[0];
  }
  function apply(next, rule) {
    if (rule === 5 || (!region && rule === 1)) {
      region = next;
      target.clip = leaf(next,0,0);
    } else if (region || rule !== 2) {
      region = {previous:region,next,rule};
      target.clip = combine(target.clip, leaf(next,0,0), rule);
    }
  }
  return {
    polygons:(points,winding,rule) => apply({points,winding},rule),
    rectangles:(boxes,rule) => apply({boxes},rule),
    offset(dx,dy) {
      if (!region || (!dx && !dy)) return;
      region = {region,shift:[dx,dy]};
      target.clip = render(region);
    },
    clear() { region = null; target.clip = undefined; },
    save() { return {region,pixels:target.clip}; },
    restore(state) { region = state.region; target.clip = state.pixels; },
  };
}
