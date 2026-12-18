import {loadFace} from '../../../../../_runtime/java2d-freetype/JavaGlyphRaster.mjs';
import {blendShapePixel,paintPrismPath} from '../../../../../_runtime/javafx-pisces/Polygon.js';
import {createPrismTextShaper} from './PrismTextShaping.js';

const size=24;
const f=Math.fround;
const families=new Map([['Latn',''],['Hebr','Hebrew'],['Arab','Arabic'],
    ['Deva','Devanagari'],['Beng','Bengali'],['Taml','Tamil'],['Telu','Telugu'],['Thai','Thai']]);
const faces=new Map(await Promise.all([...families].map(async([script,suffix])=>
    [script,await loadFace('NotoSans'+suffix+'-Regular')])));
const face=faces.get('Latn');
const masks=new Map();
const outlines=new Map();

function fontMetrics(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const tables=new Map();
    for(let i=0;i<view.getUint16(4);i++){
        const at=12+16*i;
        tables.set(String.fromCharCode(...bytes.subarray(at,at+4)),view.getUint32(at+8));
    }
    const units=view.getUint16(tables.get('head')+18), hhea=tables.get('hhea');
    const count=view.getUint16(hhea+34), hmtx=tables.get('hmtx');
    const scale=unitsValue=>f(f(unitsValue*size)/units);
    const ascent=scale(view.getInt16(hhea+4)), descent=scale(-view.getInt16(hhea+6));
    const post=tables.get('post'), os2=tables.get('OS/2');
    const style=unitsValue=>f(f(unitsValue/units)*size);
    return {ascent,height:f(ascent+descent),
        underline:[style(-view.getInt16(post+8)),style(view.getInt16(post+10))],
        strike:[style(-view.getInt16(os2+28)),style(view.getInt16(os2+26))],
        advance:glyph=>scale(view.getUint16(hmtx+4*Math.min(glyph,count-1)))};
}

const metrics=face && fontMetrics(face.fontBytes);
const shapeText=createPrismTextShaper([...faces].map(([family,font])=>[family,{
    face:font,advance:font&&fontMetrics(font.fontBytes).advance
}]),size);

function glyphOutline(family,glyph) {
    const key=family+glyph;
    if(!outlines.has(key))outlines.set(key,faces.get(family).unhintedOutline(glyph,size));
    return outlines.get(key);
}

export function layoutPrismText(text,underline=false,strike=false) {
    if(!text || !metrics)return null;
    const positioned=shapeText(text);
    const glyphs=positioned?.runs??face.glyphs(text)?.map(glyph=>({family:'Latn',glyph}));
    if(!glyphs)return null;
    let width=positioned?.width??0;
    const glyphRuns=[];
    for(const {glyph,family,pen=width} of glyphs){
        const key=family+glyph;
        if(!masks.has(key))masks.set(key,faces.get(family).unhintedMask(glyph,size));
        const shape=masks.get(key);
        if(!shape)return null;
        glyphRuns.push({pen,shape,glyph,family});
        if(!positioned)width=f(width+metrics.advance(glyph));
    }
    const decorations=[underline && metrics.underline,strike && metrics.strike].filter(Boolean);
    const layout={width,baseline:metrics.ascent,height:metrics.height,glyphRuns,decorations,ranges:positioned?.ranges};
    if(layout.ranges)layout.bounds=geometricTextBounds(layout);
    return layout;
}

function geometricTextBounds(layout) {
    // Text unions its logical line box with the zero-width outside stroke
    // bounds. The strike contributes a half-pixel pad to each contour.
    const pad=layout.decorations.length?0.5:0;
    let left=-pad,top=0,right=layout.width+pad,bottom=layout.height;
    for(const {family,glyph,pen} of layout.glyphRuns){
        const outline=glyphOutline(family,glyph);
        if(!outline)continue;
        for(let i=0;i<outline.length;){
            const op=outline[i++];
            for(let point=0;point<(op<2?1:op===2?2:3);point++){
                const x=f(pen+outline[i++]/64),y=f(layout.baseline+outline[i++]/64);
                left=Math.min(left,x-0.5);right=Math.max(right,x+0.5);
                top=Math.min(top,y-0.5);bottom=Math.max(bottom,y+0.5);
            }
        }
    }
    return {left,top,right,bottom};
}

export function prismInkBounds(layout,x,y) {
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    const baseline=Math.round(f(f(y)+layout.baseline));
    for(const {pen,shape} of layout.glyphRuns){
        if(!shape.width || !shape.height)continue;
        const x0=Math.round(f(f(x)+pen))+shape.x,y0=baseline+shape.y;
        left=Math.min(left,x0);top=Math.min(top,y0);
        right=Math.max(right,x0+shape.width);bottom=Math.max(bottom,y0+shape.height);
    }
    for(const [offset,thickness] of layout.decorations){
        const from=f(f(layout.baseline+offset)+f(y));
        left=Math.min(left,Math.floor(x));right=Math.max(right,Math.ceil(x+layout.width));
        top=Math.min(top,Math.floor(from));bottom=Math.max(bottom,Math.ceil(from+thickness));
    }
    return left<right ? {left,top,right,bottom} :
        {left:Math.floor(x),top:Math.floor(y),right:Math.floor(x)+1,bottom:Math.floor(y)+1};
}

export function paintPrismText(target,w,h,layout,x,y,color,matrix=[1,0,0,1]) {
    const [r,g,b,a]=color;
    const [xx,yx,xy,yy]=matrix;
    const opacity=Math.trunc(a);
    const translation=xx===1 && yy===1 && xy===0 && yx===0;
    if(!translation){
        const wholeRun=Math.max(...matrix.map(v=>Math.abs(v)*size))>80;
        const all=[];
        for(const {pen,family,glyph} of layout.glyphRuns){
            const outline=glyphOutline(family,glyph);
            if(!outline)return false;
            const vertices=wholeRun?all:[];
            if(wholeRun){
                // NGText appends to a float Path2D in text space first.
                // The device matrix is applied only after the run is joined.
                appendOutline(vertices,outline,x,y,matrix,pen,layout.baseline);
            }else{
                const tx=x+xx*pen+xy*layout.baseline, ty=y+yx*pen+yy*layout.baseline;
                appendOutline(vertices,outline,tx,ty,matrix);
            }
            if(!wholeRun && !paintPrismPath(target,w,h,vertices,[r,g,b,opacity]))return false;
        }
        if(wholeRun && !paintPrismPath(target,w,h,all,[r,g,b,opacity]))return false;
        return paintDecorations(target,w,h,layout,x,y,[r,g,b,opacity],matrix,false);
    }
    const baseline=Math.round(f(f(y)+layout.baseline));
    for(const {pen,shape:{x:dx,y:dy,width,height,stride,mask}} of layout.glyphRuns){
        const left=Math.round(f(f(x)+pen))+dx,top=baseline+dy;
        for(let row=Math.max(0,-top);row<Math.min(height,h-top);row++){
            for(let col=Math.max(0,-left);col<Math.min(width,w-left);col++){
                const v=mask[row*stride+col];
                const index=4*((top+row)*w+left+col);
                blendShapePixel(target,index,r,g,b,((v+1)*opacity)>>8);
            }
        }
    }
    return paintDecorations(target,w,h,layout,x,y,[r,g,b,opacity],matrix,true);
}

function appendOutline(vertices,outline,tx,ty,[xx,yx,xy,yy],u=0,v=0) {
    let open=false;
    for(let i=0;i<outline.length;){
        const op=outline[i++];
        if(op===0 && open)vertices.push(4);
        open=true;vertices.push(op);
        for(let n=0;n<(op<2?1:op===2?2:3);n++){
            const x=f(outline[i++]/64+u),y=f(outline[i++]/64+v);
            vertices.push(f(xx*x+xy*y+tx),f(yx*x+yy*y+ty));
        }
    }
    if(open)vertices.push(4);
}

function paintDecorations(target,w,h,layout,x,y,color,[xx,yx,xy,yy],translation) {
    const ranges=layout.ranges??[[0,layout.width]];
    for(const [start,width] of ranges)for(const [offset,thickness] of layout.decorations){
        const left=x+xx*start,top=y+yx*start;
        let y0=f(layout.baseline+offset);
        if(translation && thickness<=1)y0=f(Math.round(f(y0+f(top)))-f(top));
        const y1=f(y0+thickness);
        if(xy===0 && yx===0){
            paintRect(target,w,h,f(left),f(yy*y0+top),f(xx*width+left),f(yy*y1+top),color);
        }else{
            const vertices=[];
            for(const [op,u,v] of [[0,0,y0],[1,width,y0],[1,width,y1],[1,0,y1]])
                vertices.push(op,f(xx*u+xy*v+left),f(yx*u+yy*v+top));
            vertices.push(4);
            if(!paintPrismPath(target,w,h,vertices,color))return false;
        }
    }
    return true;
}

function paintRect(target,w,h,x0,y0,x1,y1,[r,g,b,a]) {
    // SWGraphics hands fillRect 16.16 origin and span. Pisces first scales
    // the row alpha, then applies the horizontal fractional edge.
    const fixed=65536;
    const left=Math.trunc(Math.min(x0,x1)*fixed),right=left+Math.trunc(f(Math.abs(x1-x0))*fixed);
    const top=Math.trunc(Math.min(y0,y1)*fixed),bottom=top+Math.trunc(f(Math.abs(y1-y0))*fixed);
    for(let y=Math.max(0,Math.floor(top/fixed));y<Math.min(h,Math.ceil(bottom/fixed));y++){
        const cy=Math.min(bottom,(y+1)*fixed)-Math.max(top,y*fixed);
        const alpha=Math.floor(a*cy/fixed);
        for(let x=Math.max(0,Math.floor(left/fixed));x<Math.min(w,Math.ceil(right/fixed));x++){
            const cx=Math.min(right,(x+1)*fixed)-Math.max(left,x*fixed);
            const value=alpha===255&&cx<fixed ? cx>>8 : Math.floor(alpha*cx/fixed);
            blendShapePixel(target,4*(y*w+x),r,g,b,value);
        }
    }
}
