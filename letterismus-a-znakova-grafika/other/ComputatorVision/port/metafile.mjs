import { rgb } from './runtime.js';
import { paintMetafileComposite, paintMetafileMaskBlt, paintMetafileParallelogram, paintMetafilePatBlt, paintMetafileTransfer, readMetafileBlt, readMetafileBrushTile, readMetafileComposite, readMetafileMaskBlt, readMetafileParallelogram, readMetafilePenTile, readMetafileTransfer } from './metafile-dib.mjs';
import { paintCosmeticLine, paintPolygonFill, readMetafilePolyDraw, readMetafilePolygons } from './metafile-poly.mjs';
import { metafileClipper } from './metafile-clip.mjs';
import { paintRegion, readRegionRectangles, readWmfRegion } from './metafile-region.mjs';
import { deviceBezierChords } from '../../../../_runtime/gdi-cubic.mjs';
import { ovalContour } from './metafile-oval.mjs';
import { angleArcContour, arcContour } from './metafile-arc.mjs';
import { wideStroke } from './metafile-stroke.mjs';
import { dashPattern } from './metafile-dash.mjs';
import { geometricDashPattern, geometricDashRuns } from './metafile-geometric-dash.mjs';
import { patternSampler, vclPatternOffset } from './metafile-pattern.mjs';
import {frameRawWmf,rawWmfPoint,wmfReferenceDisplay} from './raw-wmf-frame.mjs';
import {rawClipDisplayOffset} from './raw-wmf-clip.mjs';
import { defaultMetafileFont, metafileTextRaster, paintMetafileGlyph, readMetafileFont, readMetafileText, textEncoding } from './metafile-text.mjs';
import { scaledMetafileTextStrike } from './raw-wmf-scaled-text.mjs';
import { metafileImplicitAdvance } from './metafile-text-advance.mjs';
import { vclWmfGlyphs, vclWmfStrike } from './vcl-wmf-text.mjs';
import { paintRotatedMetafileText } from './metafile-rotated-text.mjs';
import { metafileMix } from './metafile-mix.mjs';
import { paintMetafileGradient, readMetafileGradient } from './metafile-gradient.mjs';
import { metafileGlyphIndexStrike } from './metafile-glyph-index.mjs';

const PANEL = rgb(240, 240, 240);
const CLEAR = 0x01000000; // Low 24 bits stay black for destination-dependent ROPs.
const RAW_WMF_MATTE = 0x000c0b0d; // Foreground equal to the conversion key is transparent too.
const DPI = 96;
const color = value => value & 0xffffff;
const identity = [1,0,0,1,0,0];
// GDI uses row vectors. Under A × B the point goes through A first.
function multiplyWorld([a,b,c,d,x,y],[e,f,g,h,u,v]) {
  return [a*e+b*g,a*f+b*h,c*e+d*g,c*f+d*h,x*e+y*g+u,x*f+y*h+v].map(Math.fround);
}
const malformed = () => new Error('Metafile is not valid.');
const unsupported = feature => new Error('This metafile uses an unsupported drawing operation (' + feature + ').');
const mulDiv = (value, n, d) => Math.sign(value * n / d) * Math.round(Math.abs(value * n / d));

function* readRecords(data, start, end, enhanced) {
  const header = enhanced ? 8 : 6;
  for (let at = start; at <= end - header;) {
    const type = enhanced ? data.getUint32(at, true) : data.getUint16(at + 4, true);
    const size = enhanced ? data.getUint32(at + 4, true) : data.getUint32(at, true) * 2;
    if (size < header || at + size > end || (enhanced && size % 4)) throw malformed();
    yield {type, args: new DataView(data.buffer, at + header, size - header)};
    if (type === (enhanced ? 14 : 0)) return;
    at += size;
  }
  throw malformed();
}

function readEmf(data) {
  if (data.byteLength < 88 || data.getUint32(0, true) !== 1 || data.getUint32(40, true) !== 0x464d4520) throw malformed();
  const start = data.getUint32(4, true), end = data.getUint32(48, true);
  if (start < 88 || start % 4 || start >= end || end > data.byteLength) throw malformed();
  const i = at => data.getInt32(at, true);
  const frame = [i(24), i(28), i(32), i(36)];
  const mm = [i(80), i(84)], device = [i(72), i(76)];
  if (mm.some(n => n <= 0) || device.some(n => n <= 0)) throw malformed();
  const deviceFrame = frame.map((n,k) => n*device[k%2]/(mm[k%2]*100));
  const coordinateFrame = frame.map((n, k) => mulDiv(n, device[k % 2], mm[k % 2] * 100));
  const width = mulDiv(frame[2] - frame[0], device[0], mm[0] * 100);
  const height = mulDiv(frame[3] - frame[1], device[1], mm[1] * 100);
  return {width, height, coordinateFrame, deviceFrame, records: readRecords(data, start, end, true)};
}

function readWmf(data, allowRaw=false, options) {
  if (data.byteLength < 18) throw malformed();
  const placeable = data.getUint32(0, true) === 0x9ac6cdd7, at = placeable ? 22 : 0;
  if (at + 18 > data.byteLength) throw malformed();
  if (![1, 2].includes(data.getUint16(at, true)) || data.getUint16(at + 2, true) !== 9) throw malformed();
  const end = at + data.getUint32(at + 6, true) * 2;
  if (end < at + 24 || end > data.byteLength) throw malformed();
  const records = { [Symbol.iterator]:()=>readRecords(data,at+18,end,false) };
  if (!placeable) {
    if (!allowRaw) throw malformed();
    return frameRawWmf(records,true,options);
  }
  const units = data.getUint16(14, true);
  if (!units) throw malformed();
  const coordinateFrame = [6, 8, 10, 12].map(i => data.getInt16(i, true));
  const width = mulDiv(coordinateFrame[2] - coordinateFrame[0], DPI, units);
  const height = mulDiv(coordinateFrame[3] - coordinateFrame[1], DPI, units);
  return {width, height, coordinateFrame, records};
}

const STOCK = new Map([
  [0, {brush: 0xffffff}], [1, {brush: 0xc0c0c0}], [2, {brush: 0x808080}],
  [3, {brush: 0x404040}], [4, {brush: 0}], [5, {brush: null}],
  [6, {pen: 0xffffff}], [7, {pen: 0}], [8, {pen: null}],
  [10, {font:{...defaultMetafileFont,face:'Courier'}}], [11, {font:{...defaultMetafileFont,face:'Courier'}}],
  [12, {font:{...defaultMetafileFont,face:'MS Sans Serif'}}], [13, {font:defaultMetafileFont}],
  [14, {font:defaultMetafileFont}], [16, {font:{...defaultMetafileFont,face:'Courier'}}], [17, {font:defaultMetafileFont}],
]);
async function draw(scene, enhanced, halftone, scaledBitmap=false) {
  const bitmapTarget=!!halftone;
  const {width, height, coordinateFrame: [left, top, right, bottom], records, rawWmf} = scene;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || right <= left || bottom <= top) throw malformed();
  if (width > 4096 || height > 4096 || width * height > 4_000_000) throw unsupported('large raster');
  const pixels = new Uint32Array(width * height).fill(bitmapTarget ? CLEAR|(rawWmf?RAW_WMF_MATTE:0) : PANEL), objects = new Map();
  const raster = {width, height, pixels, nonBitmap:true};
  const clip = metafileClipper(raster);
  let wx = enhanced ? 0 : left, wy = enhanced ? 0 : top;
  let rawAxes;
  let world = identity;
  let ww = enhanced ? 1 : right - left, wh = enhanced ? 1 : bottom - top;
  let vx = 0, vy = 0, vw = 1, vh = 1, mapMode = 1;
  let px = 0, py = 0, pen = 0, brush = 0xffffff, stretch = 1, winding = false;
  let penWidth = 1, scalablePen = false;
  let rop2=13, penGeometry = null, miterLimit = 10, brushOrigin = [0,0], brushPattern=null;
  const patternOffset=bitmapTarget?[0,0]:vclPatternOffset(width,height);
  let penDash = null, dashPhase = 0, bkColor = 0xffffff, opaque = true;
  let font = defaultMetafileFont, textColor = 0, textAlign = 0;
  const textRaster = metafileTextRaster();
  const scaledText = new Map();
  let moveX = 0, moveY = 0;
  let clockwise = false;
  let pathOpen = false, path = null, activeFigure = null;
  const saved = [];
  function setMix(mode) {
    if (mode<1 || mode>16) return;
    rop2=mode;
    raster.mix=mode===13?null:metafileMix(mode);
  }
  const set = (x, y, c, useMix=false) => {
    const at = y * width + x;
    if (x >= 0 && x < width && y >= 0 && y < height && (!raster.clip || raster.clip[at])) pixels[at] = useMix&&raster.mix?raster.mix(c,pixels[at]):c;
  };
  // Playback targets a pixel-center span for point and line records, while
  // the tested rectangle records use the full extent and an inclusive outline.
  const cw = right - left, ch = bottom - top;
  const spanX = width - (bitmapTarget && !enhanced ? 0 : 1);
  const spanY = height - (bitmapTarget && !enhanced ? 0 : 1);
  // The GDI+ conversion of a bare WMF targets the interval between the
  // first and last device pixel centers in its inferred recording frame.
  const rawScale=rawWmf && scaledBitmap && [(width-1)/Math.max(1,cw-1),(height-1)/Math.max(1,ch-1)];
  const rawOrigin=rawScale ? [0,0] : [left,top];
  const rawTarget=(x,y)=>rawScale?[(x-left)*rawScale[0],(y-top)*rawScale[1]]:[x-left,y-top];
  const edgeSpanX = bitmapTarget ? spanX : width, edgeSpanY = bitmapTarget ? spanY : height;
  const snapDeviceEdge = n => Math.ceil(Math.round(n*16)/16);
  const bitmapFrame = bitmapTarget && enhanced && scene.deviceFrame;
  const bitmapAxes = bitmapFrame && [0,1].map(i=>{
    const a=bitmapFrame[i], b=bitmapFrame[i+2];
    if (scaledBitmap) return {start:a, origin:0, scale:(i===0?spanX:spanY)/(b-a)};
    const start=snapDeviceEdge(a), end=snapDeviceEdge(b);
    return {start:a, origin:start-(i===0?left:top), scale:(end-start)/(b-a)};
  });
  const bitmapPoint = (value,i) => {
    const {start,origin,scale}=bitmapAxes[i];
    return origin+(value+(i===0?left:top)-start)*scale;
  };
  const baseMap = (x,y) => bitmapAxes ? [Math.round(bitmapPoint(x-left,0)),Math.round(bitmapPoint(y-top,1))]
    : [mulDiv(x-left,spanX,cw),mulDiv(y-top,spanY,ch)];
  const project = (x,y) => [world[0]*x+world[2]*y,world[1]*x+world[3]*y];
  const logical = (x,y) => {
    if (rawWmf) {
      const [a,b]=rawWmfPoint(rawAxes,x,y);
      return [a-rawOrigin[0],b-rawOrigin[1]];
    }
    if (!enhanced) return [x-wx,y-wy];
    const [a,b]=project(x,y);
    return [(a+world[4]-wx)*vw/ww+vx-left,(b+world[5]-wy)*vh/wh+vy-top];
  };
  const linearWorld = () => world[0]!==1||world[1]!==0||world[2]!==0||world[3]!==1;
  const skewWorld = () => world[1]!==0||world[2]!==0;
  function requireWorldSupport(condition,operation) {
    if (condition) throw unsupported('world transform on '+operation);
  }
  function setWorld(args,mode=4) {
    if (mode===1) {world=identity;return;}
    if (mode<2||mode>4) throw unsupported('world transform mode');
    let m=Array.from({length:6},(_,i)=>args.getFloat32(i*4,true));
    if (mode===2) m=multiplyWorld(m,world);
    if (mode===3) m=multiplyWorld(world,m);
    if (!m.every(Number.isFinite) || !(m[0]*m[3]-m[1]*m[2])) return;
    world=m;
  }
  const denominator = () => enhanced ? [cw,ch] : [ww,wh];
  const map = (x,y) => {
    const [a,b] = logical(x,y), [dw,dh] = denominator();
    if(rawWmf)return [Math.round(a),Math.round(b)];
    if(bitmapAxes)return [Math.round(bitmapPoint(a,0)),Math.round(bitmapPoint(b,1))];
    return [mulDiv(a,spanX,dw),mulDiv(b,spanY,dh)];
  };
  const rawPixelPoint = (x,y) => {
    // Scale the point and the recording origin separately. GDI stores
    // each translation and the projected point on its 28.4 grid.
    const [[sx,sy],[wx,wy],[vx,vy]]=rawAxes;
    const snap = (value,origin) => Math.round(Math.round(value*16+Math.round(origin*16))/16);
    return [snap((x-wx)*sx,vx),snap((y-wy)*sy,vy)];
  };
  const edges = (x,y) => {
    if(rawWmf)return map(x,y);
    const [a,b] = logical(x,y), [dw,dh] = denominator();
    if(bitmapAxes)return [Math.ceil(bitmapPoint(a,0)-0.5),Math.ceil(bitmapPoint(b,1)-0.5)];
    return [Math.ceil(a*edgeSpanX/dw-0.5),Math.ceil(b*edgeSpanY/dh-0.5)];
  };
  // Snap polygon and line coordinates only after projecting the original
  // physical EMF frame. Rounding the frame first can move a whole scanline.
  const fixedPoint = (x,y,physical=true) => {
    if(rawWmf)return rawScale?logical(x,y).map(n=>Math.round(n*16)/16):map(x,y);
    if(bitmapAxes) {
      const [a,b]=logical(x,y);
      return [Math.round(bitmapPoint(a,0)*16)/16,Math.round(bitmapPoint(b,1)*16)/16];
    }
    let [dw,dh] = denominator(), ox=left, oy=top;
    if (physical && scene.deviceFrame) {
      const [l,t,r,bottomRaw] = scene.deviceFrame;
      dw=r-l; dh=bottomRaw-t; ox=l; oy=t;
    }
    const sx=16*spanX/dw, sy=16*spanY/dh;
    if (!enhanced) {
      const [a,b]=logical(x,y);
      return [Math.round(a*sx)/16,Math.round(b*sy)/16];
    }
    // GDI snaps the combined world, viewport and frame translation
    // separately from the linear part of the device transform.
    const [u,v]=project(x,y);
    const tx=(world[4]-wx)*vw/ww+vx-ox;
    const ty=(world[5]-wy)*vh/wh+vy-oy;
    return [(Math.round(u*vw/ww*sx)+Math.round(tx*sx))/16,
            (Math.round(v*vh/wh*sy)+Math.round(ty*sy))/16];
  };
  const offset = (x,y) => {
    const [a,b]=project(x,y);
    return [mulDiv(a*vw/ww,spanX,cw),mulDiv(b*vh/wh,spanY,ch)];
  };
  const wmfOffset = (x,y) => rawWmf ? [Math.round(x*rawAxes[0][0]),Math.round(y*rawAxes[0][1])]
    : [mulDiv(x,spanX,ww),mulDiv(y,spanY,wh)];
  const toLogical = (x,y,physical=false) => {
    if(rawWmf) {
      const [[sx,sy],[ox,oy],[vx,vy]]=rawAxes;
      return [(x+rawOrigin[0]-vx)/sx+ox,(y+rawOrigin[1]-vy)/sy+oy];
    }
    const [l,t,r,bottom] = physical && scene.deviceFrame ? scene.deviceFrame : scene.coordinateFrame;
    if (!enhanced) return [spanX?x*ww/spanX+wx:wx,spanY?y*wh/spanY+wy:wy];
    const [a,b,c,d,tx,ty]=world, det=a*d-b*c;
    const u=(spanX?(x*(r-l)/spanX+l-vx)*ww/vw+wx:wx)-tx;
    const v=(spanY?(y*(bottom-t)/spanY+t-vy)*wh/vh+wy:wy)-ty;
    return [(d*u-c*v)/det,(-b*u+a*v)/det];
  };
  const regionCorners = (x,y) => {
    if(enhanced||rawWmf)return fixedPoint(x,y).map(Math.ceil);
    // The converted WMF applies the window origin as a separate 28.4
    // translation. Combining it with the point before snapping can grow
    // a translated region by one scanline.
    const sx=16*spanX/ww,sy=16*spanY/wh;
    return [Math.ceil((Math.round(x*sx)-Math.round(wx*sx))/16),
            Math.ceil((Math.round(y*sy)-Math.round(wy*sy))/16)];
  };
  const mappedRegion = (boxes, corners) => boxes.map(([x0,y0,x1,y1]) => [...corners(x0,y0),...corners(x1,y1)]);
  function moveTo(x, y) {
    px = moveX = x; py = moveY = y;
    dashPhase = 0;
    activeFigure = null;
  }
  function extendFigure(points) {
    if (pathOpen) {
      if (!activeFigure) {
        activeFigure = {points:[points[0]], closed:false};
        path.push(activeFigure);
      }
      for (let i = 1; i < points.length; i++) activeFigure.points.push(points[i]);
    } else strokeFigure({points,closed:false},false,true);
  }
  function lineTo(x, y) {
    extendFigure([fixedPoint(px, py), fixedPoint(x, y)]);
    px = x; py = y;
  }
  function closeFigure() {
    if (activeFigure) activeFigure.closed = true;
    activeFigure = null;
  }
  function strokeFigure({points, closed}, forceClose = false, continuous = false, prior) {
    const radii = deviceWideRadii();
    if (radii) {
      const sample=patternSampler(penGeometry?.brushPattern,brushOrigin,patternOffset,pen,opaque?bkColor:null);
      paintPolygonFill(raster,strokeContours(points,closed||forceClose,radii),pen,true,undefined,sample,raster.mix,prior);
      return;
    }
    const style = penDash && {pattern:penDash,phase:continuous?dashPhase:0,background:opaque?bkColor:null};
    for (let i = 1; i < points.length; i++) paintCosmeticLine(raster, points[i - 1], points[i], pen,style);
    if ((closed || forceClose) && points.length > 1) paintCosmeticLine(raster, points.at(-1), points[0], pen,style);
    if (continuous && style) dashPhase = style.phase;
  }
  function strokeRadii() {
    if(rawWmf) {
      const radii=rawAxes[0].map(scale=>{
        const width=Math.abs(scale*penWidth);
        return (rawScale?width:Math.round(width))/2;
      });
      if(Math.max(...radii)>4096)throw unsupported('wide stroke');
      return radii;
    }
    // Orthogonal rows keep the transformed circular nib aligned with
    // device axes, including rotation followed by nonuniform scaling.
    const [a,b,c,d]=world;
    requireWorldSupport(a*b+c*d!==0 && (penWidth>1 || penGeometry),'wide pens');
    const [dw,dh] = denominator();
    const sx = enhanced ? Math.abs(vw/ww) : 1, sy = enhanced ? Math.abs(vh/wh) : 1;
    const rx = penWidth*sx*Math.hypot(world[0],world[2])*spanX/dw/2, ry = penWidth*sy*Math.hypot(world[1],world[3])*spanY/dh/2;
    if (Math.max(rx,ry)>4096) throw unsupported('wide stroke');
    return [rx,ry];
  }
  function deviceWideRadii() {
    if (penWidth <= 1 && !penGeometry && !(scalablePen && (linearWorld() || rawWmf || scaledBitmap))) return null;
    const radii = strokeRadii();
    // A width-one CreatePen can become wide when rounded to two or more
    // device pixels. A width-zero or stock pen stays cosmetic.
    const widthOne = penWidth===1 && !penGeometry;
    const minimum = widthOne ? 0.75 : 0.5;
    // At destination scale, placeable WMF tests the logical pen width
    // along the horizontal axis before choosing cosmetic or wide playback.
    const radius=widthOne && scaledBitmap && !enhanced && !rawWmf ? radii[0] : Math.max(...radii);
    return radius>=minimum ? radii : null;
  }
  function strokeContours(points,closed,radii) {
    const options=strokeOptions();
    if (!penGeometry?.dashes) return wideStroke(points,closed,...radii,options);
    const [sx,sy]=radii.map(r=>2*r/penWidth);
    const pad=Math.max(...radii)*(penGeometry.join===2?Math.max(2,miterLimit):2)+2;
    if (!sx || !sy) return [];
    // A standalone LineTo starts a new geometric style. Within one path
    // or Polyline, the pattern keeps advancing around each vertex.
    const styled=geometricDashRuns(points,closed,penGeometry.dashes,sx,sy,width,height,pad);
    if (!styled) throw unsupported('geometric dash complexity');
    const {runs,dots}=styled;
    return [
      ...runs.flatMap(run=>wideStroke(run.points,run.closed,...radii,options)),
      ...dots.flatMap(({point,direction})=>wideStroke([point],false,...radii,{...options,dotDirection:direction})),
    ];
  }
  function strokeOutline(points,closed) {
    return strokeContours(points,closed,strokeRadii());
  }
  function strokeOptions() {
    return penGeometry ? {...penGeometry,limit:miterLimit,extended:true} : undefined;
  }
  function brushSampler(pattern=brushPattern,foreground=brush,rasterOp=false) {
    // Brush-pattern operands use the background color even when shape
    // fills are currently skipping the gaps in the same hatch.
    return patternSampler(pattern,brushOrigin,patternOffset,foreground,opaque||rasterOp?bkColor:null,textColor,bkColor);
  }
  function fillContours(points,rule) {
    paintPolygonFill(raster,points,brush,rule,undefined,brushSampler());
  }
  function beforeWideFill() {
    // The covered part of a wide stroke is excluded from a simultaneous
    // fill. Mix the stroke with the pre-fill destination at those pixels.
    if (raster.mix && pen!==null && brush!==null && deviceWideRadii()) return pixels.slice();
  }
  function drawContours(points, closed) {
    if (pathOpen) {
      for (const group of points) path.push({points:group,closed});
      activeFigure = null;
    } else {
      const prior=closed?beforeWideFill():undefined;
      if (closed) fillContours(points,winding);
      for (const group of points) strokeFigure({points:group,closed},false,false,prior);
    }
  }
  function finishPath(fill, stroke) {
    if (!path || pathOpen) return;
    const prior=fill&&stroke?beforeWideFill():undefined;
    if (fill) fillContours(path.map(f=>f.points),winding);
    if (stroke) for (const figure of path) strokeFigure(figure,fill,false,prior);
    path = null;
  }
  function checkClipRule(rule) {
    if (rule < 1 || rule > 5) throw unsupported('clipping rule ' + rule);
  }
  function selectClip(rule) {
    if (!path || pathOpen) return;
    checkClipRule(rule);
    clip.polygons(path.map(f => f.points), winding, rule);
    path = null;
  }
  function widenPath() {
    if (!path || pathOpen || pen === null || (penWidth <= 1 && !penGeometry)) return;
    path = path.flatMap(({points,closed})=>strokeOutline(points,closed).map(points=>({points,closed:true})));
  }
  function rectRegion(boxes, mapCorners, rule) {
    checkClipRule(rule);
    clip.rectangles(boxes.map(([x0,y0,x1,y1]) => [...mapCorners(x0,y0), ...mapCorners(x1,y1)]), rule);
  }
  function embeddedClip(args) {
    const u = at => args.getUint32(at, true);
    const length = u(0), rule = u(4);
    if (!length && rule === 5) {
      clip.clear();
      return;
    }
    const boxes = readRegionRectangles(args,8,length);
    // Region rectangles are recorded device coordinates rather than
    // coordinates in the application's current logical drawing window.
    rectRegion(boxes, baseMap, rule);
  }
  function regionBoundsVisible(x0,y0,x1,y1) {
    if (x1 < x0 || y1 < y0) return false;
    const [l,t] = baseMap(x0,y0), [r,b] = baseMap(x1,y1);
    if (r < 0 || l >= width || b < 0 || t >= height) return false;
    if (!raster.clip) return true;
    for (let y = Math.max(0,t); y <= Math.min(height-1,b); y++) {
      for (let x = Math.max(0,l); x <= Math.min(width-1,r); x++) {
        if (raster.clip[y*width+x]) return true;
      }
    }
    return false;
  }
  function drawRegion(args,type) {
    const u = at => args.getUint32(at,true), i = at => args.getInt32(at,true);
    const frame = type === 72;
    const start = frame ? 32 : type === 71 ? 24 : 20;
    const boxes = readRegionRectangles(args,start,u(16));
    // Recorded destination bounds accelerate clipping in device space,
    // but do not trim the union when the bounds intersect the clip.
    if (!regionBoundsVisible(i(0),i(4),i(8),i(12))) return;
    const item = type === 71 || frame ? getObject(u(20),0x80000000) : {brush,brushPattern};
    if (!item || !('brush' in item)) throw unsupported('region brush');
    const border = frame ? offset(i(24),i(28)).map(Math.abs) : null;
    paintRegion(raster,mappedRegion(boxes,regionCorners),item.brush,type === 73,border,false,brushSampler(item.brushPattern??null,item.brush));
  }
  function drawWmfRegion(args,type) {
    const u = at => args.getUint16(at,true), s = at => args.getInt16(at,true);
    const frame = type === 0x0429;
    const {region} = objects.get(u(0)) ?? {};
    if (!region) return;
    const item = type === 0x0228 || frame ? objects.get(u(2)) : {brush};
    if (!item || !('brush' in item)) return;
    const border = frame ? rawWmf ? [Math.round(Math.abs(s(6)*rawAxes[0][0])),Math.floor(Math.abs(s(4)*rawAxes[0][1]))]
      : wmfOffset(s(6),s(4)).map(Math.abs) : null;
    paintRegion(raster,mappedRegion(region,regionCorners),item.brush,type === 0x012a,border,rawWmf);
  }
  function wmfClip(index, zeroClears = true) {
    if (zeroClears && !index) {
      clip.clear();
      return;
    }
    const region = objects.get(index)?.region;
    if (!region) return;
    if (!region.length) {
      clip.clear();
      return;
    }
    if(rawWmf)return;
    // A selected region is in converter device units, not WMF logical
    // units. The second conversion uses the first conversion's right
    // and bottom bounds as its viewport extents.
    const [rw,rh]=scene.conversionViewport??[4,3];
    const convert = (x,y) => [mulDiv(x,spanX,rw),mulDiv(y,spanY,rh)];
    rectRegion(region,convert,5);
    // The converted clip ends at the last device column and nearest
    // device row projected into the VCL picture.
    const r=Math.floor((rw-1)*spanX/rw),b=mulDiv(rh-1,spanY,rh);
    clip.rectangles([[0,0,r+1,b+1]],1);
  }
  function pushState() {
    saved.push({wx,wy,ww,wh,vx,vy,vw,vh,world,mapMode,px,py,moveX,moveY,pen,penWidth,scalablePen,penGeometry,miterLimit,brushOrigin,brushPattern,penDash,dashPhase,bkColor,opaque,font,textColor,textAlign,brush,stretch,winding,clockwise,rop2,clip:clip.save()});
  }
  function popState(level) {
    const index = level < 0 ? saved.length + level : level - 1;
    if (index < 0 || index >= saved.length) return;
    const state = saved[index];
    ({wx,wy,ww,wh,vx,vy,vw,vh,world,mapMode,px,py,moveX,moveY,pen,penWidth,scalablePen,penGeometry,miterLimit,brushOrigin,brushPattern,penDash,dashPhase,bkColor,opaque,font,textColor,textAlign,brush,stretch,winding,clockwise} = state);
    setMix(state.rop2);
    if(!rawWmf)clip.restore(state.clip);
    saved.length = index;
    activeFigure = null;
  }
  function polyRecord(args, type) {
    const op = enhanced && type >= 86 ? type - 83 : type;
    const groups = readMetafilePolygons(args, enhanced, type);
    if (enhanced && op === 6 && groups[0].length) {
      if (pathOpen || penDash) {
        for (const [x,y] of groups[0]) lineTo(x,y);
        return;
      }
      const end = groups[0].at(-1);
      groups[0].unshift([px, py]);
      [px, py] = end;
    }
    const closed = enhanced ? op === 3 || op === 8 : op === 0x0324 || op === 0x0538;
    const points = groups.map(group => group.map(p => fixedPoint(...p)));
    drawContours(points, closed);
  }
  function curveChords(points) {
    if ((points.length - 1) % 3 || points.length < 4) throw malformed();
    const mapped = points.map(p => fixedPoint(...p));
    const out = [mapped[0]];
    for (let i = 0; i + 3 < mapped.length; i += 3) {
      const chords = deviceBezierChords(mapped.slice(i,i+4).flat());
      for (let j = 1; j < chords.length; j++) out.push(chords[j]);
    }
    return out;
  }
  function curveTo(points) {
    extendFigure(curveChords([[px,py], ...points]));
    [px,py] = points.at(-1);
  }
  function curveRecord(args, type) {
    const [points] = readMetafilePolygons(args, true, type);
    if (type === 5 || type === 88) curveTo(points);
    else drawContours([curveChords(points)], false);
  }
  function polyDraw(args, type) {
    for (const command of readMetafilePolyDraw(args, type)) {
      if (command.move) moveTo(...command.points[0]);
      else if (command.curve) curveTo(command.points);
      else lineTo(...command.points[0]);
      if (command.closed) {
        if (pathOpen) closeFigure();
        else lineTo(moveX,moveY);
        px = moveX; py = moveY;
      }
    }
  }
  function oval(x0,y0,x1,y1,dx,dy) {
    if (skewWorld()) {
      if (dx!==undefined && (!dx || !dy)) return rectangle(x0,y0,x1,y1);
      if (x0===x1 || y0===y1) return;
      // Transform cubic control points, not already flattened chords.
      // A logical circle can become a rotated or sheared ellipse.
      const points=ovalContour(Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1),dx,dy,fixedPoint);
      drawContours([clockwise?points.reverse():points],true);
      return;
    }
    const [ax,ay] = fixedPoint(x0,y0), [bx,by] = fixedPoint(x1,y1);
    const l = Math.min(ax,bx), t = Math.min(ay,by), r = Math.max(ax,bx), b = Math.max(ay,by);
    if (!enhanced && (l === r || t === b)) return;
    const flip = world[0]*world[3]<0;
    const drawOval = points => drawContours([clockwise !== flip ? points.reverse() : points],true);
    if (dx === undefined) drawOval(ovalContour(l,t,r,b));
    else {
      const [dw,dh] = denominator();
      const sx = enhanced ? vw/ww : 1, sy = enhanced ? vh/wh : 1;
      const cx = rawWmf ? dx*rawAxes[0][0] : dx*sx*world[0]*spanX/dw;
      const cy = rawWmf ? dy*rawAxes[0][1] : dy*sy*world[3]*spanY/dh;
      if (!dx || !dy) rectangle(x0,y0,x1,y1);
      else drawOval(ovalContour(l,t,r,b,cx,cy));
    }
  }
  function arc(type,x0,y0,x1,y1,sx,sy,ex,ey) {
    // The arc builder sets up its ellipse from snapped bounds, then uses
    // the mapped radial points to choose the start and end angles.
    const affine=skewWorld();
    const [ax,ay] = affine?[x0,y0]:fixedPoint(x0,y0,false), [bx,by] = affine?[x1,y1]:fixedPoint(x1,y1,false);
    let l = Math.min(ax,bx), t = Math.min(ay,by), r = Math.max(ax,bx), b = Math.max(ay,by);
    let start=affine?[sx,sy]:fixedPoint(sx,sy), end=affine?[ex,ey]:fixedPoint(ex,ey);
    if(bitmapTarget && !enhanced && !affine) {
      // WMF arcs use a compatible-DC box with excluded right/bottom pixels.
      // Keep the radial angles from the supplied, unshrunk box.
      const box=[l,t,r,b];
      r--; b--;
      if(pen===null && (type===46||type===47)){l-=0.25;t-=0.25;r-=0.75;b-=0.75;}
      const radial=(x,y)=>{
        const [u,v]=logical(x,y),[dw,dh]=denominator();
        const [px,py]=rawWmf?[u,v]:[u*spanX/dw,v*spanY/dh];
        return [l+(px-box[0])*(r-l)/(box[2]-box[0]),
          t+(py-box[1])*(b-t)/(box[3]-box[1])];
      };
      if(r<=l||b<=t)return;
      start=radial(sx,sy);end=radial(ex,ey);
    }
    if (l === r || t === b) return;
    const reflected = (bx-ax)*(by-ay)*(x1-x0)*(y1-y0) < 0;
    const {points,center} = arcContour(l,t,r,b,start,end,
      clockwise !== reflected,affine?fixedPoint:undefined);
    if (!points.length) return;
    if (type === 55) {
      extendFigure([fixedPoint(px,py),...points]);
      const [x,y] = toLogical(...points.at(-1),true);
      px = width>1 ? x : ex;
      py = height>1 ? y : ey;
    } else {
      if (type === 47) points.push(center);
      drawContours([points],type === 46 || type === 47);
    }
  }
  function angleArc(x,y,r,start,sweep) {
    if (!Number.isFinite(start) || !Number.isFinite(sweep)) return;
    if (r>0x7fffffff || Math.abs(sweep)>64*360) throw unsupported('large angular arc');
    const affine=skewWorld();
    const [ax,ay]=affine?[x-r,y-r]:fixedPoint(x-r,y-r), [bx,by]=affine?[x+r,y+r]:fixedPoint(x+r,y+r);
    if (bx<ax) {start=180-start;sweep=-sweep;}
    if (by<ay) {start=-start;sweep=-sweep;}
    const points=angleArcContour(Math.min(ax,bx),Math.min(ay,by),Math.max(ax,bx),Math.max(ay,by),start,sweep,affine?fixedPoint:undefined);
    extendFigure([fixedPoint(px,py),...points]);
    const [ex,ey]=toLogical(...points.at(-1),true);
    px=width>1?ex:x;
    py=height>1?ey:y;
  }
  function rectangle(x0, y0, x1, y1) {
    if (pathOpen || skewWorld() || penGeometry?.dashes || penGeometry?.brushPattern) {
      const corners = [[x0,y0],[x0,y1],[x1,y1],[x1,y0]];
      drawContours([(clockwise ? corners.reverse() : corners).map(p => fixedPoint(...p))], true);
      return;
    }
    const radii = deviceWideRadii();
    if (radii) {
      const [ax,ay] = fixedPoint(x0,y0), [bx,by] = fixedPoint(x1,y1);
      // Bare WMF playback uses the converted EMF frame and its full
      // rectangle span. The inset belongs to the placeable WMF renderer.
      const endInset=scaledBitmap&&!enhanced&&!rawWmf?1:0;
      const l = Math.min(ax,bx), t = Math.min(ay,by), r = Math.max(ax,bx)-endInset, b = Math.max(ay,by)-endInset;
      const [rx,ry] = rawScale ? radii : radii.map(n=>Math.round(n*2)/2);
      const box = (l,t,r,b)=>[[l,t],[l,b],[r,b],[r,t]];
      const prior=beforeWideFill();
      fillContours([box(l,t,r,b)],false);
      if(scaledBitmap) {
        paintPolygonFill(raster,wideStroke(box(l,t,r,b),true,rx,ry),pen,true,undefined,undefined,raster.mix,prior);
        return;
      }
      if(rawWmf) {
        const [sx,sy]=rawAxes[0];
        const corners=box(l,t,r-(Math.abs(sx)===1?1:0),b-(Math.abs(sy)===1?1:0));
        paintPolygonFill(raster,wideStroke(corners,true,rx,ry),pen,true,undefined,undefined,raster.mix,prior);
        return;
      }
      const ring = [box(l-rx,t-ry,r+rx,b+ry)];
      if (l+rx<r-rx && t+ry<b-ry) ring.push(box(l+rx,t+ry,r-rx,b-ry));
      paintPolygonFill(raster,ring,pen,false,undefined,undefined,raster.mix,prior);
      return;
    }
    // Transformed and unoutlined EMF rectangles follow the scan bounds
    // of their fixed-point contour, rather than the integer point map.
    const corner=enhanced && !bitmapTarget && (pen===null||linearWorld())
      ? (x,y)=>fixedPoint(x,y).map(Math.ceil) : edges;
    const [ax, ay] = corner(x0, y0), [bx, by] = corner(x1, y1);
    const l = Math.min(ax, bx), t = Math.min(ay, by);
    const rightEdge = Math.max(ax, bx), bottomEdge = Math.max(ay, by);
    const r = rawWmf && pen===null ? Math.ceil(Math.max(logical(x0,y0)[0],logical(x1,y1)[0])-.5)-2
      : rightEdge - (rawWmf ? (Math.abs(rawAxes[0][0])===1?1:0)
      : bitmapTarget && !enhanced ? 1 : (rightEdge === width ? 1 : 0) + (pen === null ? 1 : 0));
    const b = bottomEdge - (rawWmf ? (pen===null?(Math.abs(rawAxes[0][1])===1?2:1):Math.abs(rawAxes[0][1])===1?1:0)
      : bitmapTarget && !enhanced ? 1 : (bottomEdge === height ? 1 : 0) + (pen === null ? 1 : 0));
    if (rightEdge <= l || bottomEdge <= t) return;
    if (penDash) {
      if (l+1<r && t+1<b) fillContours([[[l+1,t+1],[l+1,b],[r,b],[r,t+1]]],false);
      const points=[[r,t],[l,t],[l,b],[r,b]];
      strokeFigure({points:clockwise?points.reverse():points,closed:true});
      return;
    }
    const sample=brushSampler();
    for (let y = Math.max(0, t); y <= Math.min(b, height - 1); y++) {
      for (let x = Math.max(0, l); x <= Math.min(r, width - 1); x++) {
        const c = pen !== null && (y === t || y === b || x === l || x === r) ? pen : sample ? sample(x,y) : brush;
        if (c !== null) set(x, y, c,true);
      }
    }
  }
  function getObject(index,stockFlag) {
    return index & stockFlag ? STOCK.get(index & ~stockFlag) : objects.get(index);
  }
  function select(index, stockFlag) {
    const item = getObject(index,stockFlag);
    if (!item) throw unsupported('selected object');
    if ('pen' in item) {
      pen = item.pen;
      penWidth = item.width ?? 1;
      scalablePen = item.scalable===true;
      penGeometry = item.geometry ?? null;
      penDash = item.dash ?? null;
      dashPhase = 0;
    }
    if ('brush' in item) {brush=item.brush;brushPattern=item.brushPattern??null;}
    if ('font' in item) font = item.font;
    if ('region' in item) wmfClip(index,false);
  }
  function newWmfObject(object) {
    let i = 0;
    while (objects.has(i)) i++;
    objects.set(i, object);
  }
  function makeBrush(style, c, hatch) {
    if (style===2 && hatch<=5) return {brush:color(c),brushPattern:{hatch}};
    if (style !== 0 && style !== 1) throw unsupported('brush style ' + style);
    return {brush: style === 1 ? null : color(c)};
  }
  function makePen(style, size, c) {
    if (style>5) throw unsupported('pen style');
    const width=style===5 ? 1 : Math.max(1,Math.abs(size));
    return {pen:style===5?null:color(c),width,scalable:style===0&&size!==0,dash:width===1?dashPattern(style):null};
  }
  function extendedPen(args) {
    const u = at => args.getUint32(at,true);
    const style = u(20), width = u(24), brushStyle = u(28), pen = color(u(32)), count = u(40);
    if (count > Math.floor((args.byteLength-44)/4)) throw malformed();
    const kind = style & 15, cap = (style>>8)&15, join = (style>>12)&15;
    if (kind === 5 || brushStyle === 1) return {pen:null};
    if (cap>2 || join>2 || (style & ~0x1330f)) throw unsupported('extended pen style');
    const hasTile=Boolean(u(4)||u(8)||u(12)||u(16));
    if (!(style & 0x10000)) {
      if (brushStyle || hasTile) throw unsupported('cosmetic pen brush');
      if (kind === 7) {
        const custom = Array.from({length:count},(_,i)=>u(44+i*4));
        if (!custom.length || custom.some(n=>!n)) throw malformed();
        return {pen,dash:dashPattern(kind,custom)};
      }
      if (!count && (kind<=4 || kind===8)) return {pen,dash:dashPattern(kind)};
      throw unsupported('extended pen style');
    }
    const size=Math.max(1,width);
    let dashes=null;
    if (kind===7) {
      const custom=Array.from({length:count},(_,i)=>u(44+i*4));
      if (!custom.length || custom.some(n=>!n)) throw malformed();
      dashes=geometricDashPattern(kind,size,cap,custom);
    } else {
      if (kind>4 || count) throw unsupported('extended pen style');
      if (kind) dashes=geometricDashPattern(kind,size,cap);
    }
    let brushPattern=null;
    if (brushStyle===2 && !hasTile && u(36)<=5) brushPattern={hatch:u(36)};
    else if ([3,5,6].includes(brushStyle) && hasTile && !u(32)) {
      const tile=readMetafilePenTile(args,count);
      // A color RGB DIB embedded with BS_PATTERN plays back as black
      // on the reference. BS_DIBPATTERN and BS_DIBPATTERNPT retain it.
      if (brushStyle!==3) brushPattern={tile};
    } else if (brushStyle || hasTile) throw unsupported('extended pen brush');
    return {pen,width:size,geometry:{cap,join,dashes,brushPattern}};
  }
  function mode(n) {
    if (rawWmf) return;
    if (n !== 1 && n !== 8) throw unsupported('map mode ' + n);
    mapMode = n;
    if (enhanced && n === 1) ww = wh = vw = vh = 1;
  }
  function stretchMode(n) {
    if (n < 1 || n > 4) throw unsupported('stretch mode ' + n);
    stretch = n;
  }
  // The display stretch records and MaskBlt round the fixed-point
  // destination before sampling it. Ordinary BitBlt uses the integer map.
  const roundedFixedPoint=(x,y)=>fixedPoint(x,y).map(Math.round);
  const scaledDibPoint=(x,y)=>logical(x,y).map((value,axis)=>{
    const {start,scale}=bitmapAxes[axis];
    const absolute=value+(axis===0?left:top);
    // GDI+ projects the point and the physical frame translation
    // separately before rounding the destination edge.
    return (Math.round(absolute*scale*16)-Math.round(start*scale*16))/16;
  });
  const scaledPlaceableDibPoint=(x,y)=>{
    // Placeable playback rounds the projected point and window origin separately.
    const edge=(point,origin,scale)=>(Math.round(point*scale*16)-Math.round(origin*scale*16))/16;
    return [edge(x,wx,spanX/ww),edge(y,wy,spanY/wh)];
  };
  function transfer(args,type,decoded) {
    requireWorldSupport(skewWorld(),'bitmap transfers');
    const record = decoded??readMetafileTransfer(args, enhanced, type);
    // GDI+ playback ignores the tested 32-bit META_STRETCHDIB blocks
    // (both orientations), unlike EMR_STRETCHDIBITS and VCL WMF playback.
    if (bitmapTarget && !enhanced && !rawWmf && type===0x0f43 && record.bitmap.depth===32) return;
    // Scaled DIB destinations reach the renderer on the 28.4 device grid
    // before their edges round to integer pixels.
    const scaledPlaceableDib=scaledBitmap && !enhanced && !rawWmf && type===0x0f43;
    const scaledEmfDib=scaledBitmap && type===81 && bitmapAxes;
    const fixedDestination=type===77 || (!bitmapTarget && (stretch===4 || (enhanced && type===81)));
    const targetMap=scaledPlaceableDib ? (x,y)=>scaledPlaceableDibPoint(x,y).map(Math.round)
      : scaledEmfDib ? (x,y)=>scaledDibPoint(x,y).map(Math.round)
      : fixedDestination?roundedFixedPoint:map;
    let samplingSize;
    if (scaledEmfDib && record.dw<0) {
      // The integer device edges can shorten the rounded sampling width.
      const start=logical(record.x,record.y), end=logical(record.x+record.dw,record.y+record.dh);
      if (end[0]<start[0]) {
        const [startX,startY]=scaledDibPoint(record.x,record.y);
        const [endX,endY]=scaledDibPoint(record.x+record.dw,record.y+record.dh);
        const projectedWidth=Math.round((start[0]-end[0])*bitmapAxes[0].scale);
        const sampleWidth=Math.max(1,Math.min(projectedWidth,Math.floor(startX)-Math.floor(endX)));
        let sampleHeight=record.dh<0 && end[1]<start[1]
          ? Math.max(1,Math.round((start[1]-end[1])*bitmapAxes[1].scale))
          : null;
        const coverageWidth=Math.round(startX)-Math.round(endX);
        if (sampleHeight!==null && (bitmapAxes[0].start!==0 || sampleWidth!==coverageWidth)) {
          // A translated or clipped horizontal span uses the next 28.4
          // edge step when selecting the integer row bounds.
          const rowExtent=Math.floor(startY+1/16)-Math.floor(endY+1/16);
          sampleHeight=Math.max(1,Math.min(sampleHeight,rowExtent));
        }
        samplingSize=[sampleWidth,sampleHeight];
      }
    } else if (scaledPlaceableDib && record.dw<0) {
      // Placeable WMF expansion repeats the sampled column when the
      // projected extent or the integer edges shorten the sampling span.
      const [startX]=scaledPlaceableDibPoint(record.x,record.y);
      const [endX]=scaledPlaceableDibPoint(record.x+record.dw,record.y+record.dh);
      const projectedWidth=mulDiv(-record.dw,spanX,ww);
      const sampleWidth=Math.max(1,Math.min(projectedWidth,Math.floor(startX)-Math.floor(endX)));
      const coverageWidth=Math.round(startX)-Math.round(endX);
      if (sampleWidth<coverageWidth) samplingSize=[sampleWidth,null];
    }
    paintMetafileTransfer(raster,record,targetMap,brush,stretch,halftone,
      rawWmf && type!==0x0d33,brushSampler(brushPattern,brush,true),scaledBitmap && (type===81 || type===0x0f43),samplingSize);
  }
  async function drawText(args,type) {
    requireWorldSupport(linearWorld(),'text');
    if (pathOpen || (textAlign&~31)) throw unsupported('metafile text layout');
    const item = readMetafileText(args,enhanced,type,textEncoding(font));
    const rotated=font.angle || font.orientation;
    if(item.glyphs && (rotated || item.graphics!==1))throw unsupported('glyph-index text layout');
    if(rotated && ((enhanced && item.graphics!==1) || font.orientation!==font.angle))
      throw unsupported('metafile text layout');
    const convertedText=scene.wmfText?.get(args.byteOffset);
    const recordedText=convertedText?.advances;
    const box = item.box && (item.options&6) ? [...map(item.box[0],item.box[1]),...map(item.box[2],item.box[3])] : null;
    const fill = ([l,t,r,b]) => {
      for (let y=Math.max(0,t);y<Math.min(height,b);y++) {
        for (let x=Math.max(0,l);x<Math.min(width,r);x++) set(x,y,bkColor);
      }
    };
    if (box && item.options&2) fill(box);
    if (!item.text && !item.glyphs?.length) return;
    const heightSize = Math.abs((enhanced?offset:wmfOffset)(0,font.height||defaultMetafileFont.height)[1]);
    if (heightSize>512) throw unsupported('large metafile text');
    const fontWidth = Math.abs((enhanced?offset:wmfOffset)(font.width,0)[0]);
    const strike = await (item.glyphs
      ?metafileGlyphIndexStrike({...font,width:fontWidth},heightSize)
      :textRaster({...font,width:fontWidth},Math.max(1,heightSize)));
    const compatibleGlyphs=convertedText &&
      await vclWmfGlyphs(font,heightSize,convertedText.axes,wmfReferenceDisplay);
    let implicitAdvance;
    if (enhanced && !item.glyphs && !item.advances && heightSize===13) {
      const [l,t,r,b] = scene.deviceFrame;
      const sx=(bitmapAxes ? bitmapAxes[0].scale : spanX/(r-l))*vw/ww;
      const sy=(bitmapAxes ? bitmapAxes[1].scale : spanY/(b-t))*vh/wh;
      implicitAdvance=metafileImplicitAdvance(font,sx,sy);
    }
    const update = textAlign&1;
    const rx = update?px:item.x, ry = update?py:item.y;
    // GDI snaps the transformed text origin to its 28.4 grid before
    // choosing a device pixel. Rounding the logical ratio directly can
    // shift a whole run when the snapped coordinate reaches a half pixel.
    let convertedScale, convertedOrigin;
    if(convertedText) {
      // The second EMF frame was stored in hundredths of a millimeter.
      // Its small rounding error can decide which side of a half pixel
      // a glyph falls on. GDI snaps the origin and offsets separately.
      const target=[spanX,spanY];
      const playback=scene.conversionViewport.map((extent,i)=>{
        const unit=wmfReferenceDisplay[i]/100_000;
        return target[i]/(Math.round(extent/unit)*unit);
      });
      convertedOrigin=rawWmfPoint(convertedText.axes,rx,ry).map((value,i)=>value*playback[i]);
      convertedScale=convertedText.axes[0].map((scale,i)=>scale*playback[i]);
    }
    if(rotated) {
      let origin=convertedOrigin, scale=convertedScale;
      if(!origin && enhanced) {
        const [l,t,r,b]=scene.deviceFrame, [a,d]=logical(rx,ry);
        const axis=[spanX/(r-l),spanY/(b-t)];
        origin=[(a+left-l)*axis[0],(d+top-t)*axis[1]];
        scale=[axis[0]*vw/ww,axis[1]*vh/wh];
      }else if(!origin) {
        scale=[spanX/ww,spanY/wh];
        origin=[(rx-wx)*scale[0],(ry-wy)*scale[1]];
      }
      const positioned=recordedText && !item.advances
        ?{...item,advances:recordedText.map(dx=>[dx,0])}:item;
      const aspect=convertedText && (convertedText.axes[0][0]/wmfReferenceDisplay[0])/
        (convertedText.axes[0][1]/wmfReferenceDisplay[1]);
      const [dx,dy]=await paintRotatedMetafileText(raster,positioned,font,strike,{
        align:textAlign,origin,scale,aspect,
        opaque:opaque&&!(item.options&2),color:textColor,background:bkColor,
        clipBox:item.options&4?box:null,
      });
      if(update){px=rx+dx;py=ry+dy;}
      return;
    }
    const snap = n => Math.round(n*16)/16;
    const origin = convertedOrigin?.map(snap) ?? fixedPoint(rx,ry);
    const [x,y] = origin.map(Math.round);
    let glyphAxes;
    if(item.glyphs && item.advances) {
      const [l,t,r,b]=scene.deviceFrame;
      glyphAxes=[
        (bitmapAxes?bitmapAxes[0].scale:spanX/(r-l))*vw/ww,
        (bitmapAxes?bitmapAxes[1].scale:spanY/(b-t))*vh/wh,
      ];
    }
    const letters = item.glyphs??Array.from(item.text);
    const shaped = [];
    let advanceX=0, advanceY=0, logicalX=0, logicalY=0;
    for (let n=0, u=0;n<letters.length;n++) {
      const c=letters[n], compatible=compatibleGlyphs?.get(c);
      const cell=compatible ?? strike.get(c);
      shaped.push({cell,compatible,x:advanceX,y:advanceY});
      if (item.advances?.[u] || recordedText) {
        const [dx,dy]=item.advances?.[u] ?? [recordedText[n],0];
        logicalX+=dx;logicalY-=dy;
        [advanceX,advanceY]=(enhanced?offset:wmfOffset)(logicalX,logicalY);
        if(convertedText)advanceX=Math.round(snap(convertedOrigin[0])+snap(logicalX*convertedScale[0]))-x;
        else if(glyphAxes) {
          // Explicit index positions retain the fractional text origin
          // as well as the separately snapped advances.
          const [a,b]=project(logicalX,logicalY);
          advanceX=Math.round(origin[0]+snap(a*glyphAxes[0]))-x;
          advanceY=Math.round(origin[1]+snap(b*glyphAxes[1]))-y;
        }
      } else advanceX+=implicitAdvance?.(c,cell.w) ?? cell.w;
      u+=item.glyphs?1:c.length;
    }
    const runWidth=convertedText?Math.round(logicalX*convertedScale[0]):advanceX;
    const startX=x-(textAlign&6 ? ((textAlign&6)===6?Math.ceil(runWidth/2):runWidth) : 0);
    const startY=y-((textAlign&24)===24?strike.ascent:(textAlign&8)?strike.height:0);
    const clipBox=item.options&4 ? box : null;
    if (opaque && !(item.options&2)) {
      let end=convertedText?Math.ceil(convertedOrigin[0]+logicalX*convertedScale[0])-(x-startX):startX+runWidth;
      // The compatible-mode opaque band includes glyph ink that extends
      // past the advances. Left-aligned playback also includes its
      // trailing pixel, unlike the tested right-aligned runs.
      const trailing=(textAlign&6)===2?0:1;
      for (const {x,compatible} of shaped) if (compatible?.paintWidth)
        end=Math.max(end,startX+x+compatible.left+compatible.paintWidth+trailing);
      const band=[startX,startY,end,startY+strike.height];
      fill(clipBox?[Math.max(band[0],clipBox[0]),Math.max(band[1],clipBox[1]),
                    Math.min(band[2],clipBox[2]),Math.min(band[3],clipBox[3])]:band);
    }
    for (const {cell,compatible,x,y} of shaped)
      paintMetafileGlyph(raster,cell,startX+x,startY+y+((item.glyphs?cell:compatible)?.top??0),textColor,clipBox);
    if (update) {
      if (item.advances || recordedText) {px=rx+logicalX;py=ry+logicalY;}
      else {
        const [fx,fy]=fixedPoint(rx,ry);
        [px,py]=toLogical(fx+startX+advanceX-x,fy+advanceY,true);
      }
    }
  }
  async function drawRawText(layout) {
    const {background,clip,shaped,rotation}=layout;
    const boxToTile=([l,t,r,b])=>{
      const box=[...rawTarget(l,t),...rawTarget(r,b)];
      return rawScale?box.map(Math.ceil):box;
    };
    if(background){
      const [l,t,r,b]=boxToTile(background);
      for(let y=Math.max(0,t);y<Math.min(height,b);y++){
        for(let x=Math.max(0,l);x<Math.min(width,r);x++)set(x,y,bkColor);
      }
    }
    const box=clip&&boxToTile(clip);
    if(rotation) {
      const {origin:[x,y],font,item}=rotation;
      const options={...rotation,origin:rawTarget(x,y),color:textColor,background:bkColor,clipBox:box};
      let base=null;
      if(rawScale){
        const [sx,sy]=rawAxes[0], radians=font.angle*Math.PI/1800;
        const along=Math.hypot(sx*Math.cos(radians),sy*Math.sin(radians));
        base=rawScaledStrike(font,along,sy);
        options.scale=rawAxes[0];
        options.strike=undefined;
      }
      await paintRotatedMetafileText(raster,item,font,base,options);
    }else if(rawScale && shaped.length){
      const strike=rawScaledStrike(font,...rawAxes[0]);
      for(const {letter,x} of shaped){
        const [tx,ty]=rawTarget(layout.left+x,layout.top);
        paintMetafileGlyph(raster,strike.get(letter),Math.round(tx),Math.round(ty),textColor,box);
      }
    }else{
      for(const {cell,x} of shaped)paintMetafileGlyph(raster,cell,layout.left+x-left,
        layout.top+layout.baselineShift+(cell.top||0)-top,textColor,box);
    }
    if(layout.cursor)[px,py]=layout.cursor;
  }
  function rawScaledStrike(font,sx,sy) {
    const key=JSON.stringify([font,sx,sy]);
    if(!scaledText.has(key)){
      if(scaledText.size>=24)scaledText.delete(scaledText.keys().next().value);
      const [x,y]=scene.referenceDisplay;
      scaledText.set(key,scaledMetafileTextStrike(font,sx,sy,x/y));
    }
    return scaledText.get(key);
  }
  let lastRawClip=null;
  for (const {type, args, rawAxes:axes, rawTransfer, rawText, rawClip} of records) {
    if(rawWmf) {
      rawAxes=rawScale ? [axes[0].map((scale,i)=>scale*rawScale[i]),axes[1],rawTarget(...axes[2])] : axes;
      if(rawClip!==lastRawClip||type===0x0127) {
        clip.clear();
        const [dx,dy]=rawClipDisplayOffset(rawClip);
        const relative=boxes=>boxes.map(([l,t,r,b])=>{
          const box=[...rawTarget(l+dx,t+dy),...rawTarget(r+dx,b+dy)];
          return rawScale?box.map(Math.ceil):box;
        });
        if(rawClip?.included)clip.rectangles(relative(rawClip.included),5);
        if(rawClip?.excluded.length)clip.rectangles(relative(rawClip.excluded),4);
        lastRawClip=rawClip;
      }
    }
    const i = at => args.getInt32(at, true), u = at => args.getUint32(at, true);
    const s = at => args.getInt16(at, true), w = at => args.getUint16(at, true);
    if (enhanced) {
      switch (type) {
        case 2: case 5: case 85: case 88: curveRecord(args, type); break;
        case 3: case 4: case 6: case 7: case 8:
        case 86: case 87: case 89: case 90: case 91: polyRecord(args, type); break;
        case 14: break;
        case 9: if (mapMode === 8 && i(0) && i(4)) {ww = i(0); wh = i(4);} break;
        case 10: wx = i(0); wy = i(4); break;
        case 11: if (mapMode === 8 && i(0) && i(4)) {vw = i(0); vh = i(4);} break;
        case 12: vx = i(0); vy = i(4); break;
        case 13: brushOrigin = [i(0),i(4)]; break;
        case 15: set(...map(i(0), i(4)), color(u(8)),true); break;
        case 17: mode(i(0)); break;
        case 18: if (i(0)===1 || i(0)===2) opaque = i(0)===2; break;
        case 19: winding = i(0) === 2; break;
        case 20: setMix(i(0)); break;
        case 21: stretchMode(i(0)); break;
        case 22: textAlign = u(0); break;
        case 24: textColor = color(u(0)); break;
        case 25: bkColor = color(u(0)); break;
        case 26: clip.offset(...offset(i(0),i(4))); break;
        case 27: moveTo(i(0),i(4)); break;
        case 29: case 30:
          requireWorldSupport(linearWorld(),'rectangle clips');
          rectRegion([[i(0),i(4),i(8),i(12)]], map, type === 29 ? 4 : 1); break;
        case 33: pushState(); break;
        case 34: popState(i(0)); break;
        case 35: setWorld(args); break;
        case 36: setWorld(args,u(24)); break;
        case 37: select(u(0), 0x80000000); break;
        case 38: objects.set(u(0), makePen(u(4), i(8), u(16))); break;
        case 39: objects.set(u(0), makeBrush(u(4), u(8),u(12))); break;
        case 40: objects.delete(u(0)); break;
        case 41: angleArc(i(0),i(4),u(8),args.getFloat32(12,true),args.getFloat32(16,true)); break;
        case 42: oval(i(0),i(4),i(8),i(12)); break;
        case 43: rectangle(i(0), i(4), i(8), i(12)); break;
        case 44: oval(i(0),i(4),i(8),i(12),i(16),i(20)); break;
        case 45: case 46: case 47: case 55: arc(type,i(0),i(4),i(8),i(12),i(16),i(20),i(24),i(28)); break;
        case 54: lineTo(i(0), i(4)); break;
        case 56: case 92: polyDraw(args, type); break;
        case 57: if (u(0) === 1 || u(0) === 2) clockwise = u(0) === 2; break;
        case 58: {
          const value = u(0);
          if (value>=1) miterLimit = value;
          break;
        }
        case 59: if (!pathOpen) { pathOpen = true; path = []; activeFigure = null; } break;
        case 60: pathOpen = false; activeFigure = null; break;
        case 61: closeFigure(); break;
        case 62: finishPath(true, false); break;
        case 63: finishPath(true, true); break;
        case 64: finishPath(false, true); break;
        case 65: break; // The stored path already contains the flattened chords.
        case 66: widenPath(); break;
        case 67: selectClip(u(0)); break;
        case 68: pathOpen = false; path = null; activeFigure = null; break;
        case 71: case 72: case 73: case 74:
          requireWorldSupport(linearWorld(),'rectangular regions');
          drawRegion(args,type); break;
        case 75: embeddedClip(args); break;
        case 76: case 77: {
          requireWorldSupport(skewWorld(),'BitBlt destination transform');
          const record=readMetafileBlt(args,type);
          if (record.skipped) break;
          if (record.bitmap) transfer(args,type,record);
          else paintMetafilePatBlt(raster,record,type===77?roundedFixedPoint:map,brush,brushSampler(brushPattern,brush,true));
          break;
        }
        case 78: {
          requireWorldSupport(skewWorld(),'MaskBlt destination transform');
          const record=readMetafileMaskBlt(args);
          if (!record.skipped) paintMetafileMaskBlt(raster,record,roundedFixedPoint,brush,brushSampler(brushPattern,brush,true),stretch,halftone);
          break;
        }
        case 79: paintMetafileParallelogram(raster,readMetafileParallelogram(args),fixedPoint); break;
        case 80: case 81: transfer(args, type); break;
        case 82: objects.set(u(0),readMetafileFont(args,true)); break;
        case 83: case 84: await drawText(args,type); break;
        case 93: case 94: objects.set(u(0),{brush:0,brushPattern:readMetafileBrushTile(args,type===93)}); break;
        case 95: objects.set(u(0),extendedPen(args)); break;
        case 114: case 116:
          requireWorldSupport(skewWorld(),'bitmap compositing');
          paintMetafileComposite(raster,readMetafileComposite(args,type),map);
          break;
        case 118: paintMetafileGradient(raster,readMetafileGradient(args),roundedFixedPoint); break;
        default: throw unsupported('EMF ' + type);
      }
    } else {
      switch (type) {
        case 0: break;
        case 0x001e: pushState(); break;
        case 0x0102: if (w(0)===1 || w(0)===2) opaque = w(0)===2; break;
        case 0x0103: mode(w(0)); break;
        case 0x0104: setMix(w(0)); break;
        case 0x0106: winding = w(0) === 2; break;
        case 0x0107: stretchMode(w(0)); break;
        case 0x0127: popState(s(0)); break;
        case 0x012a: case 0x012b: case 0x0228: case 0x0429: drawWmfRegion(args,type); break;
        case 0x012c: if(!rawWmf)wmfClip(w(0)); break;
        // WMF selects a slot in its own object table. The EMF stock
        // encoding has no effect on the Windows WMF playback.
        case 0x012d: if (!(w(0) & 0x8000)) select(w(0), 0); break;
        case 0x012e: textAlign = w(0); break;
        case 0x01f0: objects.delete(w(0)); break;
        case 0x0201: bkColor = color(u(0)); break;
        case 0x0209: textColor = color(u(0)); break;
        case 0x020b: if(!rawWmf){wx=s(2);wy=s(0);}break;
        case 0x020c: if(!rawWmf){ww=s(2);wh=s(0);}break;
        case 0x020d: case 0x020e: case 0x020f: case 0x0211: case 0x0410: case 0x0412:
          if(!rawWmf)throw unsupported('WMF '+type.toString(16));
          break; // The frame pass supplies the raw recording transform.
        case 0x0213: lineTo(s(2), s(0)); break;
        case 0x0214: moveTo(s(2),s(0)); break;
        case 0x0220: if(!rawWmf)clip.offset(...wmfOffset(s(2),s(0))); break;
        case 0x02fa: newWmfObject(makePen(w(0), s(2), u(6))); break;
        case 0x02fb: newWmfObject(readMetafileFont(args,false)); break;
        case 0x02fc: newWmfObject(makeBrush(w(0), u(2))); break;
        case 0x0324: case 0x0325: case 0x0538: polyRecord(args, type); break;
        case 0x0415: case 0x0416:
          if(!rawWmf)rectRegion([[s(6),s(4),s(2),s(0)]],map,type === 0x0415 ? 4 : 1);
          break;
        case 0x0418: oval(s(6),s(4),s(2),s(0)); break;
        case 0x041b: rectangle(s(6), s(4), s(2), s(0)); break;
        case 0x041f: set(...(rawScale?rawPixelPoint:map)(s(6),s(4)),color(u(0)),true); break;
        case 0x0521: case 0x0a32:
          if(rawWmf)await drawRawText(rawText);
          else await drawText(args,type);
          break;
        case 0x061c: oval(s(10),s(8),s(6),s(4),s(2),s(0)); break;
        case 0x06ff: newWmfObject({region:readWmfRegion(args)}); break;
        case 0x0817: case 0x081a: case 0x0830:
          arc(type === 0x0817 ? 45 : type === 0x081a ? 47 : 46,s(14),s(12),s(10),s(8),s(6),s(4),s(2),s(0)); break;
        case 0x0b41: case 0x0f43: transfer(args, type); break;
        // Raw WMF converts SETDIBTODEV to an EMF scan band. The VCL and
        // placeable playback paths do not paint that band.
        case 0x0d33: if(rawWmf)transfer(args,type,rawTransfer);break;
        default: throw unsupported('WMF ' + type.toString(16));
      }
    }
    if (!ww || !wh) throw malformed();
  }
  return {width,height,pixels,nonBitmap:true};
}

export async function decodeVclMetafile(buffer, extension) {
  const data = new DataView(buffer);
  try {
    if(extension==='.emf')return await draw(readEmf(data),true);
    const scene=readWmf(data);
    let hasRegions=false,hasText=false;
    for(const {type,args} of scene.records) {
      if(type===0x06ff)hasRegions=true;
      if(type===0x0521)hasText=true;
      if(type===0x02fb && args.byteLength>=8 && (args.getInt16(4,true) || args.getInt16(6,true)))
        hasText=true;
      if(type===0x0a32 && args.byteLength>=8) {
        const count=args.getUint16(4,true), options=args.getUint16(6,true);
        if((options&6?16:8)+count+count%2===args.byteLength)hasText=true;
      }
    }
    if(hasText) {
      try {
        const options={textStrike:vclWmfStrike};
        const {coordinateFrame:[,,right,bottom]}=await frameRawWmf(scene.records,false,options);
        if(right>1&&bottom>1) {
          const viewport=[right-1,bottom-1];
          const second=await frameRawWmf(scene.records,true,{...options,viewport});
          scene.conversionViewport=viewport;
          scene.wmfText=new Map(second.records.filter(r=>r.rawText)
            .map(r=>[r.args.byteOffset,{advances:r.rawText.recordedAdvances,axes:r.rawAxes}]));
        }
      }catch {
        // Text outside the measured recording fonts and sizes still uses
        // the ordinary WMF playback, rather than approximating the frame.
      }
    }
    if(hasRegions && !scene.conversionViewport) {
      try {
        const {coordinateFrame:[,,right,bottom]}=await frameRawWmf(scene.records,false);
        if(right>1&&bottom>1)scene.conversionViewport=[right-1,bottom-1];
      }catch {
        // Other VCL records may still be playable even when the frame
        // model cannot infer their first conversion bounds.
      }
    }
    return await draw(scene,false);
  } catch (error) {
    if (error instanceof RangeError) throw malformed();
    throw error;
  }
}

// GDI+ Bitmap(filename) paints a GDI metafile into a transparent 32bpp
// bitmap. EMF dimensions include both ends of the physical frame.
export async function decodeMetafileBitmap(buffer, enhanced, options) {
  const data = new DataView(buffer);
  const scene = enhanced ? readEmf(data) : await readWmf(data,true,options);
  if (enhanced) {
    scene.width++;
    scene.height++;
  }
  const target=options?.targetSize;
  const scaled=target && (scene.width!==target[0] || scene.height!==target[1]);
  if (scaled) [scene.width,scene.height] = target;
  const {stretchHalftone}=await import('../../../../_runtime/gdi-halftone/stretch.mjs');
  const {width,height,pixels} = await draw(scene,enhanced,stretchHalftone,scaled);
  const bgra = new Uint8Array(width*height*4);
  for (let i=0; i<pixels.length; i++) {
    const pixel=pixels[i], at=i*4;
    if ((pixel&CLEAR)||(scene.rawWmf&&pixel===RAW_WMF_MATTE)) continue;
    bgra[at]=pixel>>>16;
    bgra[at+1]=(pixel>>>8)&255;
    bgra[at+2]=pixel&255;
    bgra[at+3]=255;
  }
  return {width,height,bgra};
}
