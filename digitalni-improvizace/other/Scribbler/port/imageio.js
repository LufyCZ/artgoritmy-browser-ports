import { encodeImageIORGB } from '../../../../_runtime/java-imageio-png/ImageIO.mjs';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';

// PaletteBuilder's deepest-first octree reduction, with frequency-based pruning.
export function indexedPixels(rgba) {
    let currSize=0, root=null;
    const reduceList=Array(9).fill(null);
    function insert(node,r,g,b,level) {
        if(!node) {
            node={level,isLeaf:level>8,count:0,r:0,g:0,b:0,children:Array(8).fill(null),childCount:0,next:null};
            if(node.isLeaf) currSize++;
        }
        node.count++; node.r+=r; node.g+=g; node.b+=b;
        if(!node.isLeaf) {
            const shift=8-level, branch=(((r>>shift)&1)<<2)|(((g>>shift)&1)<<1)|((b>>shift)&1);
            if(!node.children[branch]) {
                node.childCount++;
                if(node.childCount===2) {node.next=reduceList[level];reduceList[level]=node;}
            }
            node.children[branch]=insert(node.children[branch],r,g,b,level+1);
        }
        return node;
    }
    const leaves=node=>node.isLeaf?1:node.children.reduce((sum,c)=>sum+(c?leaves(c):0),0);
    function reduce() {
        let level=8;
        while(level>=0 && !reduceList[level]) level--;
        if(level<0) return;
        let node=reduceList[level], current=node, count=node.count;
        // ImageIO compares the next node's count but selects the current
        // node, then removes its successor unless the head was selected.
        while(current.next) {
            if(count>current.next.count) {node=current;count=current.count;}
            current=current.next;
        }
        if(node===reduceList[level]) reduceList[level]=node.next;
        else {const successor=node.next;node.next=successor.next;node=successor;}
        if(node.isLeaf) return;
        currSize-=leaves(node)-1; node.isLeaf=true; node.children.fill(null); node.childCount=0;
    }
    // The Java builder visits the source from the last pixel to the first.
    for(let i=rgba.length-4;i>=0;i-=4) {
        root=insert(root,rgba[i],rgba[i+1],rgba[i+2],0);
        if(currSize>256) reduce();
    }
    const palette=[];
    function collect(node) {
        if(node.isLeaf) {node.index=palette.length/3; palette.push(Math.trunc(node.r/node.count),Math.trunc(node.g/node.count),Math.trunc(node.b/node.count));}
        else for(const c of node.children) if(c) collect(c);
    }
    if(root) collect(root);
    const indices=new Uint8Array(rgba.length/4);
    for(let i=0;i<indices.length;i++) {
        let node=root;
        while(!node.isLeaf) {
            const s=8-node.level;
            node=node.children[(((rgba[i*4]>>s)&1)<<2)|(((rgba[i*4+1]>>s)&1)<<1)|((rgba[i*4+2]>>s)&1)];
        }
        indices[i]=node.index;
    }
    return {palette,indices};
}
export function encodeGIF(image) {
    const {palette,indices}=indexedPixels(image.data), out=[];
    const word=v=>out.push(v&255,(v>>8)&255);
    for(const c of 'GIF89a') out.push(c.charCodeAt(0));
    const paletteBits=Math.max(1,Math.ceil(Math.log2(palette.length/3)));
    word(image.width); word(image.height); out.push(0xf0|(paletteBits-1),0,0);
    for(let i=0;i<3*(1<<paletteBits);i++) out.push(palette[i]??palette[i%3]??0);
    // Java writes interlaced rows and uses 8-bit codes as its starting
    // sample size even when the global table holds fewer colors.
    out.push(0x2c); word(0); word(0); word(image.width); word(image.height);
    out.push(0x40|(paletteBits-1),8);
    const dictionary=new Map(), packed=[];
    let acc=0,bits=0,width=9,next=258,prefix=-1;
    const code=v=>{
        acc|=v<<bits;bits+=width;
        while(bits>=8){packed.push(acc&255);acc>>>=8;bits-=8;}
    };
    code(256);
    for(const [start,step] of [[0,8],[4,8],[2,4],[1,2]]) {
        for(let y=start;y<image.height;y+=step) for(let x=0;x<image.width;x++) {
            const symbol=indices[y*image.width+x];
            if(prefix<0) {prefix=symbol;continue;}
            const key=(prefix<<8)|symbol, found=dictionary.get(key);
            if(found!==undefined){prefix=found;continue;}
            code(prefix);
            if(next===4096) {code(256);dictionary.clear();width=9;next=258;}
            else {
                dictionary.set(key,next);
                if(next++===(1<<width)) width++;
            }
            prefix=symbol;
        }
    }
    if(prefix>=0)code(prefix);
    code(257); if(bits) packed.push(acc&255);
    for(let i=0;i<packed.length;i+=255) {const block=packed.slice(i,i+255);out.push(block.length,...block);}
    out.push(0,0x3b);
    return new Uint8Array(out);
}
export function encodeBMP(image) {
    const stride=(image.width*3+3)&~3, bytes=new Uint8Array(54+stride*image.height), v=new DataView(bytes.buffer);
    bytes[0]=66;bytes[1]=77;v.setUint32(2,bytes.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);
    v.setInt32(18,image.width,true);v.setInt32(22,image.height,true);v.setUint16(26,1,true);v.setUint16(28,24,true);
    v.setUint32(34,stride*image.height,true);
    for(let y=0;y<image.height;y++) for(let x=0;x<image.width;x++) {
        const src=(y*image.width+x)*4, dst=54+(image.height-1-y)*stride+x*3;
        bytes[dst]=image.data[src+2];bytes[dst+1]=image.data[src+1];bytes[dst+2]=image.data[src];
    }
    return bytes;
}
export async function writeImage(image,type) {
    // ImageIO.write returns false without a writer (including TIFF in the original Java 6 runtime).
    if(!['gif','bmp','jpg','jpeg','png'].includes(type)) return null;
    if(type==='gif') return new Blob([encodeGIF(image)],{type:'image/gif'});
    if(type==='bmp') return new Blob([encodeBMP(image)],{type:'image/bmp'});
    if(type==='png') return encodeImageIORGB(image);
    const jpeg=encodeJpeg(image,75);
    jpeg[12]=2; // The default ImageIO JPEG writer marks JFIF version 1.02.
    return new Blob([jpeg],{type:'image/jpeg'});
}
