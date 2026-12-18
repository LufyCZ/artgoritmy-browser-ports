// The Java2D drawLine fast path turns BasicStroke into a square-capped
// parallelogram. Each non-horizontal edge casts a signed coverage area to
// its right. Accumulating each edge's changes in a float32 buffer before
// scanning the row preserves coverage that straddles an 8-bit threshold.
function addEdgeRow(changes,left,right,row,[a,b,sign],touched) {
    const height=b[1]-a[1];
    const lo=Math.max(a[1],row), hi=Math.min(b[1],row+1);
    if(lo>=hi)return;
    const slope=(b[0]-a[0])/height;
    const ax=a[0]+(lo-a[1])*slope, bx=a[0]+(hi-a[1])*slope;
    const add=(start,finish,h)=>{
        const mid=(start+finish)/2;
        if(mid>=right)return;
        const column=Math.max(left,Math.floor(mid));
        const inside=mid<left?h:(column+1-mid)*h;
        const i=column-left;
        changes[i]+=Math.fround(sign*inside);
        changes[i+1]+=Math.fround(sign*(h-inside));
        touched[0]=Math.min(touched[0],i);
        touched[1]=Math.max(touched[1],i+1);
    };
    const direction=Math.sign(slope);
    let start=ax, y=lo;
    if(direction){
        let boundary=direction>0?Math.max(left,Math.floor(ax)+1):Math.min(right,Math.ceil(ax)-1);
        for(;boundary>=left&&boundary<=right&&direction*(boundary-bx)<0;boundary+=direction){
            const next=lo+(boundary-ax)/slope;
            add(start,boundary,next-y);
            start=boundary; y=next;
        }
    }
    add(start,bx,hi-y);
}
const mul255=(a,b)=>Math.floor((a*b+127)/255);
// Java 8's XRender pipe expands both bytes to 16 bits before premultiplying.
const xrPremultiply=(channel,alpha)=>((channel*256+255)*(alpha*256+255))>>>24;
function blend(data,i,premultiplied,alpha,coverage) {
    const old=data[i+3];
    if(old===255){
        data[i]=mul255(premultiplied[0],coverage)+mul255(data[i],255-alpha);
        data[i+1]=mul255(premultiplied[1],coverage)+mul255(data[i+1],255-alpha);
        data[i+2]=mul255(premultiplied[2],coverage)+mul255(data[i+2],255-alpha);
    }else{
        const keep=mul255(old,255-alpha), sum=alpha+keep;
        if(!sum)return;
        for(let c=0;c<3;c++)data[i+c]=Math.round(255*(mul255(premultiplied[c],coverage)+mul255(data[i+c],keep))/sum);
        data[i+3]=sum;
    }
}
// Java 8's XRender pipe uses Pisces masks on an 8 × 8 grid. Pisces
// clips each mask to its tile bounds and advances edges in float32.
function paintPiscesMask(corners,left,top,right,bottom,pixel) {
    const subpixels=8;
    const f32=Math.fround;
    const vertices=corners.map(([x,y])=>[f32(x)*subpixels,f32(y)*subpixels]);
    const edges=[];
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(let i=0;i<vertices.length;i++){
        let [x0,y0]=vertices[i], [x1,y1]=vertices[(i+1)%vertices.length];
        if(y1<y0){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];}
        const from=Math.max(top*subpixels,Math.ceil(y0));
        const to=Math.min(bottom*subpixels,Math.ceil(y1));
        if(from>=to)continue;
        const slope=f32(f32(x1-x0)/f32(y1-y0));
        const x=f32(x0+f32(f32(from-y0)*slope));
        edges.push({from,to,x,slope});
        minX=Math.min(minX,x0,x1);
        maxX=Math.max(maxX,x0,x1);
        minY=Math.min(minY,from);
        maxY=Math.max(maxY,to);
    }
    const first=Math.max(left,Math.floor(Math.ceil(minX)/subpixels));
    const last=Math.min(right,Math.ceil(Math.ceil(maxX)/subpixels));
    if(last<=first)return;
    const counts=new Uint8Array(last-first);
    for(let y=Math.floor(minY/subpixels);y<Math.ceil(maxY/subpixels);y++){
        let rowLeft=last,rowRight=first;
        for(let sample=0;sample<subpixels;sample++){
            const sy=y*subpixels+sample;
            let spanLeft=Infinity,spanRight=-Infinity;
            for(const edge of edges){
                if(sy<edge.from||sy>=edge.to)continue;
                const crossing=Math.trunc(edge.x);
                edge.x=f32(edge.x+edge.slope);
                spanLeft=Math.min(spanLeft,crossing);
                spanRight=Math.max(spanRight,crossing);
            }
            const from=Math.max(first*subpixels,spanLeft);
            const to=Math.min(last*subpixels,spanRight);
            if(from>=to)continue;
            const start=Math.floor(from/subpixels), end=Math.ceil(to/subpixels);
            rowLeft=Math.min(rowLeft,start);
            rowRight=Math.max(rowRight,end);
            for(let x=start;x<end;x++)
                counts[x-first]+=Math.min(to,(x+1)*subpixels)-Math.max(from,x*subpixels);
        }
        for(let x=rowLeft;x<rowRight;x++){
            const coverage=Math.floor(counts[x-first]*255/64+.25);
            if(coverage)pixel(x,y,coverage);
            counts[x-first]=0;
        }
    }
}
export function drawLine(image,p,pp,color,width=1,left=0,top=0,onScreen=false) {
    if (width < 0) throw new Error('java.lang.IllegalArgumentException: negative width');
    if(!color.a)return;
    // Java2D premultiplies the source color before applying the coverage mask.
    const premultiply=onScreen?xrPremultiply:mul255;
    const rgb=[color.r,color.g,color.b].map(channel=>premultiply(channel,color.a));
    const x=p.x+.499,y=p.y+.499,u=pp.x+.499,v=pp.y+.499;
    const half=width===0? .0625:width/2;
    const paint=(x,y,coverage)=>{
        if(coverage)blend(image.data,4*((y-top)*image.width+x-left),rgb,mul255(coverage,color.a),coverage);
    };
    const pixel=(x,y,area)=>paint(x,y,Math.floor(area*255.9999));
    const pisces=corners=>paintPiscesMask(corners,left,top,left+image.width,top+image.height,paint);
    if(x===u||y===v){
        const l=Math.min(x,u)-half,r=Math.max(x,u)+half;
        const t=Math.min(y,v)-half,b=Math.max(y,v)+half;
        if(onScreen){
            pisces([[l,t],[l,b],[r,b],[r,t]]);
            return;
        }
        const first=Math.max(left,Math.floor(l)),last=Math.min(left+image.width,Math.ceil(r));
        for(let py=Math.max(top,Math.floor(t));py<Math.min(top+image.height,Math.ceil(b));py++){
            const vertical=Math.min(py+1,b)-Math.max(py,t);
            for(let px=first;px<last;px++)
                pixel(px,py,vertical*(Math.min(px+1,r)-Math.max(px,l)));
        }
        return;
    }
    const len=Math.hypot(u-x,v-y),dx=(u-x)*half/len,dy=(v-y)*half/len;
    const corners=[[x-dx+dy,y-dy-dx],[x-dx-dy,y-dy+dx],
        [u+dx-dy,v+dy+dx],[u+dx+dy,v+dy-dx]];
    if(onScreen){
        pisces(corners);
        return;
    }
    const tip=corners.reduce((i,p,j)=>p[1]<corners[i][1]?j:i,0);
    const a=corners[tip], b=corners[(tip+1)%4], c=corners[(tip+3)%4], d=corners[(tip+2)%4];
    const [l,r]= (b[0]-a[0])/(b[1]-a[1]) < (c[0]-a[0])/(c[1]-a[1])?[b,c]:[c,b];
    const edges=[[a,l,1],[l,d,1],[a,r,-1],[r,d,-1]];
    const first=Math.max(left,Math.floor(Math.min(...corners.map(p=>p[0]))));
    const last=Math.min(left+image.width,Math.ceil(Math.max(...corners.map(p=>p[0]))));
    if(last<=first)return;
    const changes=new Float32Array(last-first+1);
    const touched=[0,0];
    for(let py=Math.max(top,Math.floor(a[1]));py<Math.min(top+image.height,Math.ceil(d[1]));py++){
        touched[0]=changes.length; touched[1]=-1;
        for(const edge of edges)addEdgeRow(changes,first,last,py,edge,touched);
        if(touched[1]<0)continue;
        let covered=0;
        const tail=touched[1]+1;
        for(let i=touched[0];i<tail;i++){
            covered+=changes[i]; changes[i]=0;
            if(i<last-first&&covered>0)pixel(first+i,py,Math.min(1,covered));
        }
        // A right edge beyond the clip still leaves the rest of the row covered.
        if(covered*255.9999>=1)
            for(let i=tail;i<last-first;i++)pixel(first+i,py,Math.min(1,covered));
    }
}

function rasterBounds(width,height,clip) {
    const left=clip?Math.min(width,Math.max(0,clip[0])):0;
    const top=clip?Math.min(height,Math.max(0,clip[1])):0;
    const right=clip?Math.min(width,clip[0]+clip[2]):width;
    const bottom=clip?Math.min(height,clip[1]+clip[3]):height;
    if(right<=left||bottom<=top)return null;
    return {left,top,width:right-left,height:bottom-top};
}

export function drawingRaster(width,height,background,clip,context) {
    const bounds=rasterBounds(width,height,clip);
    if(!bounds)return null;
    const inverse=255-background.a,premultiply=context?xrPremultiply:mul255;
    const [red,green,blue]=[background.r,background.g,background.b].map(channel=>premultiply(channel,background.a));
    const base=mul255(238,inverse);
    // Swing's live dirty-region repaint retains the opaque backing pixels.
    // A fresh display or export raster starts over the system panel color.
    const backing=context&&inverse?context.getImageData(bounds.left,bounds.top,bounds.width,bounds.height):null;
    const data=backing?.data??new Uint8ClampedArray(bounds.width*bounds.height*4);
    for(let i=0;i<data.length;i+=4){
        const painted=backing&&data[i+3]===255;
        data[i]=red+(painted?mul255(data[i],inverse):base);
        data[i+1]=green+(painted?mul255(data[i+1],inverse):base);
        data[i+2]=blue+(painted?mul255(data[i+2],inverse):base);
        data[i+3]=255;
    }
    return {left:bounds.left,top:bounds.top,image:{width:bounds.width,height:bounds.height,data}};
}

export function paintSurface(g,background,clip=null) {
    const bounds=rasterBounds(g.canvas.width,g.canvas.height,clip);
    if(!bounds)return null;
    const {left,top,width,height}=bounds;
    g.fillStyle=background;g.fillRect(left,top,width,height);
    return {image:g.getImageData(left,top,width,height),left,top};
}
export function xorPixel(data,offset,color) {
    data[offset] ^= color.r ^ 255; data[offset+1] ^= color.g; data[offset+2] ^= color.b;
}
export function xorRect(image,p1,p2,color,width,left=0,top=0) {
    const x=Math.min(p1.x,p2.x), y=Math.min(p1.y,p2.y);
    const right=Math.max(p1.x,p2.x), bottom=Math.max(p1.y,p2.y);
    const pixels=image.data, stride=image.width;
    const span=(row,a,b)=>{
        const start=Math.max(left,a), end=Math.min(left+stride,b);
        for(let i=4*((row-top)*stride+start-left),stop=i+4*(end-start);i<stop;i+=4)
            xorPixel(pixels,i,color);
    };
    const stroke=Math.max(1,width);
    const lo=-Math.floor(stroke/2), hi=lo+stroke;
    const minY=Math.max(top,y+lo), maxY=Math.min(top+image.height,bottom+hi);
    for(let row=minY;row<maxY;row++){
        // The wide XOR path drops the endpoints of a collapsed horizontal
        // rectangle. Width zero uses the inclusive DrawRect primitive.
        if(width>0 && y===bottom){span(row,x,right);continue;}
        const innerLeft=x+hi, innerRight=right+lo;
        if(row<y+hi || row>=bottom+lo || innerLeft>=innerRight)
            span(row,x+lo,right+hi);
        else{
            span(row,x+lo,innerLeft);
            span(row,innerRight,right+hi);
        }
    }
}
