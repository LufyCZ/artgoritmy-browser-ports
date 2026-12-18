import { jDraw } from './jDraw.js';
import { MyPoints } from './MyPoints.js';
import { Color, int } from './java.js';
import { crc32 } from '../../../../_runtime/java-imageio-png/ImageIO.mjs';
import { Deflate } from '../../../../_runtime/pako/deflate.mjs';
import { Inflate } from '../../../../_runtime/pako/inflate.mjs';

export function encodeProject(panel) {
    if (!panel) throw new Error('java.lang.NullPointerException');
    const xml = ['<?xml version="1.0" encoding="UTF-8"?>\n'];
    const idByValue = new Map(), nextId = new Map(), references = new Map();
    const colors = [
        ['background', panel.background, 0xffeeeeee],
        ['foreground', panel.foreground, 0xff333333]
    ].filter(([, color, defaultRGB]) => color && (color.getRGB() >>> 0) !== defaultRGB);
    function count(value) {
        if (value === null) return;
        references.set(value, (references.get(value) ?? 0) + 1);
    }
    for (const [, color] of colors) count(color);
    for (const list of new Set([panel.lines, panel.points])) {
        for (const point of list) {
            if (point && !references.has(point)) count(point.color);
            count(point);
        }
    }
    function declareId(value, type) {
        const index = nextId.get(type) ?? 0;
        nextId.set(type, index + 1);
        const id = type + index;
        idByValue.set(value, id);
        return id;
    }
    function tag(depth, name, attributes = '', body) {
        const indent = ' '.repeat(depth);
        if (body === undefined) {
            xml.push(indent, '<', name, attributes, '/>\n');
        } else if (typeof body === 'function') {
            xml.push(indent, '<', name, attributes, '>\n');
            body(depth + 1);
            xml.push(indent, '</', name, '>\n');
        } else {
            xml.push(indent, '<', name, attributes, '>', String(body), '</', name, '>\n');
        }
    }
    const reference = (depth, id) => tag(depth, 'object', ` idref="${id}"`);
    function fields(depth, className, id, entries) {
        for (const [name, value] of entries) {
            tag(depth, 'void', ` class="${className}" method="getField"`, child => {
                tag(child, 'string', '', name);
                tag(child, 'void', ' method="set"', args => {
                    reference(args, id);
                    if (typeof value === 'number') tag(args, 'int', '', value);
                    else object(args, value);
                });
            });
        }
    }
    function object(depth, value) {
        if (value === null) return tag(depth, 'null');
        if (idByValue.has(value)) return reference(depth, idByValue.get(value));
        const shared = references.get(value) > 1;
        if (value instanceof Color) {
            // Java's ColorUIResource delegate saves its RGB constructor only.
            const type = value.uiResource ? 'ColorUIResource' : 'Color';
            const scope = value.uiResource ? 'javax.swing.plaf' : 'java.awt';
            const id = shared ? ` id="${declareId(value, type)}"` : '';
            const channels = value.uiResource ? [value.r, value.g, value.b] : [value.r, value.g, value.b, value.a];
            return tag(depth, 'object', ` class="${scope}.${type}"${id}`, child => {
                for (const channel of channels) tag(child, 'int', '', channel);
            });
        }
        if (value instanceof MyPoints) {
            const className = 'scribbler.MyPoints';
            const entries = [['x', value.x, -1], ['y', value.y, -1], ['color', value.color, null], ['size', value.size, 0]]
                .filter(([, field, initial]) => field !== initial);
            const id = shared || entries.length ? declareId(value, 'MyPoints') : null;
            return tag(depth, 'object', ` class="${className}"${id ? ` id="${id}"` : ''}`,
                entries.length ? child => fields(child, className, id, entries) : undefined);
        }
        throw new Error('java.lang.IllegalArgumentException');
    }
    function vector(depth, name, list) {
        if (!list.length) return;
        const property = ` property="${name}"`;
        if (idByValue.has(list)) {
            return tag(depth, 'void', property, child => reference(child, idByValue.get(list)));
        }
        const id = panel.lines === panel.points ? ` id="${declareId(list, 'Vector')}"` : '';
        tag(depth, 'void', id + property, child => {
            for (const point of list) tag(child, 'void', ' method="add"', arg => object(arg, point));
        });
    }
    const dimensions = [['width', panel.width], ['height', panel.height]].filter(([, value]) => value !== 0);
    const hasDrawing = panel.lines.length || panel.points.length;
    // Match the Java 8 Metal bean defaults and use the exact property order
    // of the native writer. Undo pointers do not have bean setters.
    tag(0, 'java', ' version="1.8.0_514" class="java.beans.XMLDecoder"', child => {
        tag(child, 'object', ' class="java.awt.Dimension"' + (dimensions.length ? ' id="Dimension0"' : ''),
            dimensions.length ? depth => fields(depth, 'java.awt.Dimension', 'Dimension0', dimensions) : undefined);
        tag(child, 'object', ' class="scribbler.jDraw"' + (hasDrawing ? ' id="jDraw0"' : ''),
            hasDrawing || colors.length ? depth => {
                for (const [name, color] of colors) tag(depth, 'void', ` property="${name}"`, arg => object(arg, color));
                vector(depth, 'lines', panel.lines);
                vector(depth, 'points', panel.points);
            } : undefined);
    });
    return xml.join('');
}
// Parse data, never execute JavaBeans statements supplied by a project.
export function parseXML(text, recoverIncomplete = false) {
    const error=()=>{throw new Error('org.xml.sax.SAXParseException: Invalid XML document');};
    const entity=s=>s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,n)=>{
        if(n[0]==='#') return String.fromCodePoint(parseInt(n.slice(n[1]==='x'?2:1),n[1]==='x'?16:10));
        return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[n];
    });
    const root={tag:'root',attrs:{},children:[],text:''}, stack=[root];
    const recover=()=>{
        if(!recoverIncomplete)error();
        const document=root.children[0];
        if(document?.tag!=='java')return {children:[]};
        // XMLDecoder can return completed top-level objects after a SAX
        // error. The open child and anything nested in it were not closed.
        if(stack[1]===document&&stack[2])document.children.pop();
        return document;
    };
    const tokens=text.matchAll(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<[^>]*>|[^<]+/g);
    let offset=0;
    for(const match of tokens) {
        if(match.index!==offset)return recover();
        const [token]=match;
        offset+=token.length;
        if(token.startsWith('<?') || token.startsWith('<!--')) continue;
        if(token.startsWith('<!')) error();
        if(token.startsWith('</')) {
            if(stack.length<2 || token!==`</${stack.at(-1).tag}>`)return recover();
            stack.pop();
        } else if(token.startsWith('<')) {
            const m=/^<([\w.$:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>$/.exec(token);
            if(stack.length>128)error();
            if(!m)return recover();
            const node={tag:m[1],attrs:{},children:[],text:''};
            for(const a of m[2].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) node.attrs[a[1]]=entity(a[2]??a[3]);
            stack.at(-1).children.push(node);
            if(!m[3]) stack.push(node);
        } else stack.at(-1).text+=entity(token);
    }
    if(offset!==text.length||stack.length!==1||root.children.length!==1||root.children[0].tag!=='java')
        return recover();
    return root.children[0];
}
function decodeAwtColor(args,tags,uiResource) {
    const color=(...values)=>{
        const c=new Color(...values);
        if(uiResource)c.uiResource=true;
        return c;
    };
    if (uiResource && args.length===1 && args[0] instanceof Color) {
        const {r,g,b,a}=args[0];
        return color(r,g,b,a);
    }
    if (!uiResource && args.length===2 && Number.isInteger(args[0]) && tags[1]==='boolean') {
        const [packed,hasAlpha]=args;
        return color(packed>>>16&255,packed>>>8&255,packed&255,hasAlpha ? packed>>>24 : 255);
    }
    if ((args.length===3 || !uiResource && args.length===4) && tags.includes('float') &&
        tags.every(tag=>['byte','short','int','long','float'].includes(tag))) {
        const values=args.map(Math.fround);
        if (values.length===3 && values.some(value=>value<0 || value>1))
            throw new Error('java.lang.IllegalArgumentException: Color parameter outside of expected range');
        // java.awt.Color multiplies the binary32 channels by 255 as
        // floats, then adds a double 0.5 and truncates to an integer.
        return color(...values.map(value=>int(Math.fround(value*255)+0.5)));
    }
    return color(...args);
}
export function decodeProject(xml,canvas=null,random,{recoverIncomplete=false}={}) {
    const root=parseXML(xml,recoverIncomplete), ids=new Map();
    const dimensions=new WeakSet();
    const unsupported=s=>{throw new Error(`java.lang.IllegalArgumentException: ${s}`);};
    function evaluate(node,parent=null) {
        const {tag,attrs:a,children:c}=node;
        if(a.idref) {
            if(!ids.has(a.idref)) unsupported(`Unbound variable: ${a.idref}`);
            const value=ids.get(a.idref);
            for(const child of c) evaluate(child,value);
            return value;
        }
        if(tag==='null') return null;
        if(['int','long','short','byte','float','double'].includes(tag)) {
            if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(node.text.trim())) unsupported(node.text);
            return Number(node.text);
        }
        if(tag==='boolean') return node.text.trim()==='true';
        if(tag==='string') return node.text;
        if(a.method==='getField') {
            const owner=a.class??parent?.javaClass, name=evaluate(c[0]);
            if(!(['scribbler.MyPoints','java.awt.Dimension','java.awt.Point'].includes(owner)) || !['x','y','size','color','width','height'].includes(name)) unsupported(name);
            const field={field:name};if(a.id)ids.set(a.id,field);
            for(const child of c.filter(x=>x.tag==='void'))evaluate(child,field);
            return field;
        }
        if(parent?.field && (a.method==='set' || a.method==='get')) {
            const values=c.filter(x=>x.tag!=='void').map(x=>evaluate(x)),target=values[0];
            if(!(target instanceof MyPoints) && !(target && typeof target==='object' && ('width' in target || 'x' in target))) unsupported(a.method);
            if(a.method==='set') target[parent.field]=values[1];
            return target[parent.field];
        }
        if(tag==='void') {
            const argumentsList=c.filter(x=>x.tag!=='void');
            const values=argumentsList.map(x=>evaluate(x));
            const insert=a.method==='insertElementAt'||a.method==='add'&&values.length===2;
            const replace=a.method==='setElementAt';
            const remove=a.method==='removeElementAt'||a.method==='remove'&&argumentsList[0]?.tag==='int';
            let value;
            if(a.property || a.field) {
                const name=a.property??a.field;
                if(name==='class' || name==='__proto__' || name==='constructor' || name==='prototype') unsupported(name);
                if(values.length) {
                    const allowed=parent instanceof jDraw ? ['points','lines','background','preferredSize','minimumSize','maximumSize','size','bounds','foreground','font','name','enabled','visible','opaque','doubleBuffered','layout','alignmentX','alignmentY','border'] :
                        parent instanceof MyPoints ? ['x','y','size','color'] : ['width','height','x','y'];
                    if(!allowed.includes(name)) unsupported(name);
                    parent[name]=values[0];
                }
                value=parent[name];
            } else if(a.method==='setSize'&&dimensions.has(parent)) {
                if(values.length!==2||values.some(number=>typeof number!=='number'))unsupported(a.method);
                parent.width=int(Math.ceil(values[0]));
                parent.height=int(Math.ceil(values[1]));
            } else if(insert||replace||remove) {
                const indexLast=a.method==='insertElementAt'||replace;
                const index=values[indexLast?1:0];
                if(!Array.isArray(parent)||values.length!==(remove?1:2)||!Number.isInteger(index)||
                    index<0||index>=parent.length+Number(insert))unsupported(a.method);
                const point=values[indexLast?0:1];
                if(insert)parent.splice(index,0,point);
                else if(replace)parent[index]=point;
                else {
                    const [removed]=parent.splice(index,1);
                    if(a.method==='remove')value=removed;
                }
            } else if(a.method==='add' || a.method==='addElement') {
                if(!Array.isArray(parent)) unsupported(a.method);
                parent.push(values[0]); value=true;
            } else if(a.method==='clear' || a.method==='removeAllElements') {
                if(!Array.isArray(parent)) unsupported(a.method);
                parent.length=0;
            } else if(a.index!==undefined && Array.isArray(parent)) {
                if(values.length) parent[int(Number(a.index))]=values[0];
                value=parent[int(Number(a.index))];
            } else if(a.method?.startsWith('set')) {
                const name=a.method[3].toLowerCase()+a.method.slice(4);
                return evaluate({...node,attrs:{property:name}},parent);
            } else unsupported(a.method??tag);
            if(a.id) ids.set(a.id,value);
            for(const child of c.filter(x=>x.tag==='void')) evaluate(child,value);
            return value;
        }
        if(tag!=='object' && tag!=='array') unsupported(tag);
        if(a.method && a.class!=='java.lang.Class' && a.method!=='new')unsupported(a.method);
        const argumentsList=c.filter(x=>x.tag!=='void');
        const args=argumentsList.map(x=>evaluate(x));
        let obj;
        switch(a.class) {
            case 'java.lang.Class':
                if(a.method!=='forName' || !['scribbler.MyPoints','java.awt.Dimension','java.awt.Point'].includes(args[0]))unsupported(a.method);
                obj={javaClass:args[0]};break;
            case 'java.awt.Dimension':
                obj={width:args[0]??0,height:args[1]??0};
                dimensions.add(obj);
                break;
            case 'java.awt.Point': obj={x:args[0]??0,y:args[1]??0}; break;
            case 'java.awt.Color': case 'javax.swing.plaf.ColorUIResource':
                if(a.field) {
                    const colors={white:[255,255,255],lightGray:[192,192,192],gray:[128,128,128],darkGray:[64,64,64],black:[0,0,0],red:[255,0,0],pink:[255,175,175],orange:[255,200,0],yellow:[255,255,0],green:[0,255,0],magenta:[255,0,255],cyan:[0,255,255],blue:[0,0,255]};
                    const name=a.field.toLowerCase().replace('_','');
                    const entry=Object.entries(colors).find(([k])=>k.toLowerCase()===name);
                    if(!entry)unsupported(a.field);obj=new Color(...entry[1]);
                } else obj=decodeAwtColor(args,argumentsList.map(x=>x.tag),a.class==='javax.swing.plaf.ColorUIResource');
                break;
            case 'scribbler.MyPoints': obj=new MyPoints(...args); break;
            case 'scribbler.jDraw': obj=new jDraw(canvas,random); break;
            case 'java.util.Vector': case 'java.util.ArrayList': obj=[]; break;
            case 'java.awt.FlowLayout': case 'java.awt.Font': case 'javax.swing.plaf.FontUIResource': obj={}; break;
            default: unsupported(a.class);
        }
        if(a.id) ids.set(a.id,obj);
        for(const child of c.filter(x=>x.tag==='void')) evaluate(child,obj);
        return obj;
    }
    const values=root.children.filter(c=>c.tag!=='void').map(c=>evaluate(c));
    if(values.length<2) throw new Error('java.lang.ArrayIndexOutOfBoundsException: '+values.length);
    const [dim,panel]=values;
    if(!dim || !Number.isInteger(dim.width) || !Number.isInteger(dim.height) || !(panel instanceof jDraw))
        throw new Error('java.lang.ClassCastException');
    const integer=v=>Number.isInteger(v) && v>=-2147483648 && v<=2147483647;
    if(!Array.isArray(panel.points) || !Array.isArray(panel.lines) || ![...panel.points,...panel.lines].every(p=>p===null ||
        p instanceof MyPoints && [p.x,p.y,p.size].every(integer) && (p.color===null || p.color instanceof Color)))
        throw new Error('java.lang.ClassCastException');
    panel.width=dim.width; panel.height=dim.height;
    return panel;
}
export async function gzip(xml) {
    // GZIPOutputStream uses level six and writes zero for the OS byte.
    const compressed = new Deflate({level:6, gzip:true, header:{os:0}});
    if (!compressed.push(xml, true)) throw new Error(compressed.msg);
    return new Response(compressed.result).blob();
}
function gzipHeaderEnd(bytes, view, start) {
    const eof = () => new Error('java.io.EOFException');
    const size = bytes.length - start;
    if (size < 2) throw eof();
    if (view.getUint16(start,true)!==0x8b1f) throw new Error('java.util.zip.ZipException: Not in GZIP format');
    if (size < 3) throw eof();
    if (bytes[start+2]!==8) throw new Error('java.util.zip.ZipException: Unsupported compression method');
    if (size < 10) throw new Error('java.io.EOFException: Unexpected end of ZLIB input stream');
    const flags=bytes[start+3];
    let offset=start+10;
    if (flags & 4) {
        if (offset+2>bytes.length) throw eof();
        offset+=2+view.getUint16(offset,true);
        if (offset>bytes.length) throw eof();
    }
    for (const flag of [8,16]) if (flags & flag) {
        const end=bytes.indexOf(0,offset);
        if (end===-1) throw eof();
        offset=end+1;
    }
    if (flags & 2) {
        if (offset+2>bytes.length) throw eof();
        if (view.getUint16(offset,true)!==(crc32(bytes.subarray(start,offset)) & 0xFFFF))
            throw new Error('java.util.zip.ZipException: Corrupt GZIP header');
        offset+=2;
    }
    return offset;
}

function recoverProjectStream(bytes, view, start) {
    const chunks=[];
    let readError=false;
    while (start<bytes.length) {
        const member=new Inflate({raw:true});
        if (!member.push(bytes.subarray(start),true)) {
            readError=true;
            break;
        }
        if (!member.ended) {
            // An incomplete deflate stream can still have emitted the XML
            // that Java handed to XMLDecoder before it reached EOF.
            chunks.push(...member.chunks);
            const {output,next_out,avail_out}=member.strm;
            if (next_out && avail_out) chunks.push(output.subarray(0,next_out));
            readError=true;
            break;
        }
        const data=member.result;
        chunks.push(data);
        // XMLDecoder can keep the XML it read before Java checks the trailer.
        // Java only reads another member after a valid trailer and header.
        const trailer=start+member.strm.next_in;
        if (trailer+8>bytes.length || view.getUint32(trailer,true)!==crc32(data) ||
            view.getUint32(trailer+4,true)!==data.length) {
            readError=true;
            break;
        }
        if (trailer+8===bytes.length) break;
        try {start=gzipHeaderEnd(bytes,view,trailer+8);}
        catch {break;}
    }
    const data=new Uint8Array(chunks.reduce((sum,chunk)=>sum+chunk.length,0));
    let offset=0;
    for (const chunk of chunks) {
        data.set(chunk,offset);
        offset+=chunk.length;
    }
    return {data,readError};
}

function decodeProjectXml(data,readError=false) {
    const empty=()=>new Error('java.lang.ArrayIndexOutOfBoundsException: 0');
    const [a,b,c,d]=data.subarray(0,4);
    const utf32le=a===0x3c&&b===0&&c===0&&d===0;
    const utf32be=a===0&&b===0&&c===0&&d===0x3c;
    const little=a===0xff&&b===0xfe || a===0x3c&&b===0&&c===0x3f&&d===0;
    const big=a===0xfe&&b===0xff || a===0&&b===0x3c&&c===0&&d===0x3f;
    const declaration=text=>/^<\?xml\s[\s\S]*?\?>/.exec(text)?.[0]||'';
    const declaredEncoding=text=>/\sencoding\s*=\s*(["'])([^"']+)\1/.exec(declaration(text))?.[2].toLowerCase();
    let xml='',fastReader=false;
    try {
        if (utf32le||utf32be) {
            // Java recognizes the opening angle bracket in either byte
            // order. The tested Java 8 reader rejects UTF-32 BOMs.
            const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
            for(let i=0;i+4<=data.length;i+=4) {
                const point=view.getUint32(i,utf32le);
                if(point>=0xd800&&point<=0xdfff) throw empty();
                xml+=String.fromCodePoint(point);
            }
            const label=declaredEncoding(xml);
            const labels=utf32le?['utf-32le','iso-10646-ucs-4']:['utf-32be','utf-32','iso-10646-ucs-4'];
            if(label&&!labels.includes(label)) throw empty();
        } else if (little||big) {
            const encoding=little?'utf-16le':'utf-16be';
            xml=new TextDecoder(encoding).decode(data);
            const label=declaredEncoding(xml);
            if(label&&label!=='utf-16'&&label!==encoding) throw empty();
        } else {
            const utf8=new TextDecoder();
            const end=data.indexOf(0x3e);
            const head=utf8.decode(data.subarray(0,end<0?data.length:end+1));
            const label=declaredEncoding(head);
            if (/^(?:iso[-_]?8859[-_]?1|latin1|l1|iso-ir-100)$/.test(label)) {
                // XML's ISO-8859-1 maps C1 bytes directly. Web TextDecoder
                // maps that label to Windows-1252 instead.
                for(let i=0;i<data.length;i+=16384) xml+=String.fromCharCode(...data.subarray(i,i+16384));
            } else {
                const ascii=label==='us-ascii'||label==='ascii';
                if (ascii && data.some(byte=>byte>127)) throw empty();
                const decoder=label&&!ascii?new TextDecoder(label):utf8;
                fastReader=decoder.encoding==='utf-8';
                xml=decoder.decode(data);
            }
        }
    } catch (error) {
        if (error instanceof RangeError) throw empty();
        throw error;
    }
    if (readError&&!fastReader) {
        // Java's general charset reader returns full 8192-char reads after
        // the declaration. An I/O error discards its unfinished read.
        const start=declaration(xml).length, block=8192;
        xml=xml.slice(0,start+Math.floor((xml.length-start)/block)*block);
    }
    if (!xml) throw empty();
    return xml;
}

export async function gunzip(file, onHeader = () => {}) {
    const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer);
    const start=gzipHeaderEnd(bytes,view,0);
    onHeader();
    let payload;
    try {
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        payload={data:new Uint8Array(await new Response(stream).arrayBuffer())};
    } catch {
        payload=recoverProjectStream(bytes,view,start);
    }
    return decodeProjectXml(payload.data,payload.readError);
}
