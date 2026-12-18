import bidiFactory from '../../../../../_runtime/bidi-js/bidi.mjs';

const harfBuzz=await import('../../../../../_runtime/harfbuzz/index.mjs').catch(()=>null);
const bidi=bidiFactory();
const marks=/\p{M}/u;
const rtl=/[\p{Script=Hebrew}\p{Script=Arabic}]/u;
const bidiFormat=/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const joinControl=/[\u200c\u200d]/u;
const variation=/[\ufe0e\ufe0f]/u;
const textControl=/[\u00ad\u200b\u2060\ufeff\ufe0e\ufe0f]/u;
const inheritLevel=/[\u200c\u200d\u202a-\u202e\u2066-\u2069]/u;
const invisibleSimple=/[\u200e\u200f\u202a-\u202e]/u;
const unsupported=/[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Common}\p{Script=Inherited}]|[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;
const complexLtrScripts=[
    ['Deva',/\p{Script=Devanagari}/u],
    ['Beng',/\p{Script=Bengali}/u],
    ['Taml',/\p{Script=Tamil}/u],
    ['Telu',/\p{Script=Telugu}/u],
    ['Thai',/\p{Script=Thai}/u]
];
const complexLtrFamily=script=>complexLtrScripts.some(([family])=>family===script);
const needsScriptShaping=text=>complexLtrScripts.some(([,test])=>test.test(text));
const neutralPunctuation=/^(?=\p{Script=Common})[\p{P}\p{S}]$/u;
const scripts=[
    ['Latn',/\p{Script=Latin}|[0-9]/u],
    ['Grek',/\p{Script=Greek}/u],
    ['Cyrl',/\p{Script=Cyrillic}/u],
    ['Hebr',/\p{Script=Hebrew}/u],
    ['Arab',/\p{Script=Arabic}/u],
    ...complexLtrScripts
];
const pangoScale=1024;
const f=Math.fround;

function needsMarkShaping(text) {
    return marks.test(text)&&marks.test(text.replace(/[\ufe0e\ufe0f]/gu,''));
}

function shapeBuffer(buffer,font,text,script,level) {
    buffer.reset();
    buffer.addText(text);
    buffer.setScript(script);
    buffer.setDirection(level&1?harfBuzz.Direction.RTL:harfBuzz.Direction.LTR);
    if(joinControl.test(text))buffer.setClusterLevel(harfBuzz.ClusterLevel.MONOTONE_CHARACTERS);
    buffer.guessSegmentProperties();
    harfBuzz.shape(font,buffer);
    return buffer.getGlyphInfosAndPositions();
}

function scriptItems(chars,from,to,forward) {
    // Pango itemizes a JavaFX run. Common characters take a neighboring
    // script, preferring the preceding item when both have a script.
    const items=[];
    let script=chars.slice(from,to).find(char=>char.script)?.script;
    script??=chars.slice(0,from).findLast(char=>char.script)?.script??'Latn';
    for(let i=from;i<to;i++){
        const char=chars[i], next=char.script??script;
        if(!items.length||next!==script){
            // In left-to-right Pango items, a separating space uses
            // the next physical face when the script changes.
            const previous=items.at(-1);
            const complexFallback=complexLtrFamily(script)||complexLtrFamily(next);
            const toAsciiNumber=complexLtrFamily(script)&&/^[0-9]$/.test(char.text);
            const spaces=forward&&(!complexFallback||toAsciiNumber)?(previous?.text.match(/ +$/u)?.[0]??''):'';
            if(spaces)previous.text=previous.text.slice(0,-spaces.length);
            items.push({script:next,text:spaces});
        }
        items.at(-1).text+=char.text;
        script=next;
    }
    return items;
}

function complexLtrPhysicalItems(text,family,fonts) {
    const chars=[...text];
    // The pinned font cascade uses the primary face for common
    // punctuation and Bengali for a danda, even inside Devanagari.
    const punctuation=chars.map(char=>neutralPunctuation.test(char)
        ? ['Latn','Beng',family].find(candidate=>fonts.get(candidate)?.face.glyphFor(char.codePointAt(0)))
        : undefined);
    const items=[];
    for(let start=0;start<chars.length;){
        let end=start+1,chosen=punctuation[start]??family;
        if(chars[start]===' '){
            while(chars[end]===' ')end++;
            // Pango includes the spaces adjacent to fallback punctuation
            // in that face. Other spaces keep the script font's advance.
            chosen=punctuation[start-1]??punctuation[end]??family;
        }
        if(items.at(-1)?.family!==chosen)items.push({family:chosen,text:''});
        items.at(-1).text+=chars.slice(start,end).join('');
        start=end;
    }
    return items;
}

function physicalItems(text,family,fonts) {
    if(family==='Latn')return [{family,text}];
    if(complexLtrFamily(family))return complexLtrPhysicalItems(text,family,fonts);
    const {face}=fonts.get(family);
    const items=[];
    for(const segment of text.match(/\p{Script=Common}+|[^\p{Script=Common}]+/gu)){
        // Pango picks the primary font for punctuation and adjacent
        // neutral characters if the script font lacks those glyphs.
        const fallback=/^\p{Script=Common}/u.test(segment)&&
            [...segment].some(char=>!bidiFormat.test(char)&&!joinControl.test(char)&&!textControl.test(char)&&
                !face.glyphFor(char.codePointAt(0)));
        const chosen=fallback?'Latn':family;
        if(items.at(-1)?.family!==chosen)items.push({family:chosen,text:''});
        items.at(-1).text+=segment;
    }
    return items;
}

function complexItems(text,level) {
    if(!bidiFormat.test(text))return [{text,level}];
    // Pango itemizes the JavaFX run independently. The explicit
    // embeddings were resolved by JavaFX; overrides and isolates
    // can still split the run into Pango items of their own.
    const source=text.replace(/[\u202a-\u202c]/gu,'\u00ad');
    const {levels}=bidi.getEmbeddingLevels(source,level&1?'rtl':undefined);
    const items=[];
    for(let start=0,end=1;end<=text.length;end++){
        if(levels[end]!==levels[start]){
            items.push({text:text.slice(start,end),level:levels[start]});
            start=end;
        }
    }
    return items;
}

function positionedRun(items,fonts,buffer,level,complex) {
    let advance=0;
    const runs=[];
    for(const {text,script} of items){
        const family=fonts.has(script)?script:'Latn';
        const entry=fonts.get(family);
        if(!entry)return null;
        if(complex){
            for(const part of physicalItems(text,family,fonts)){
                const source=fonts.get(part.family);
                if(!source)return null;
                const space=source.face.glyphFor(0x20);
                for(const item of complexItems(part.text,level)){
                    const hasIgnoredControl=joinControl.test(item.text)||textControl.test(item.text);
                    for(const {codepoint,xAdvance,cluster} of shapeBuffer(buffer,source.font,item.text,script,item.level)){
                        // HarfBuzz emits a zero-width space for a default
                        // ignorable in a shaped item, including join controls.
                        // Ligatures can share the control's source cluster.
                        if(bidiFormat.test(item.text[cluster]??'')||(hasIgnoredControl&&codepoint===space&&!xAdvance)){
                            // JavaFX maps Pango's empty-glyph sentinel to glyph zero
                            // in the primary font, at the same zero advance.
                            runs.push({family:'Latn',glyph:0,pen:f(advance)/pangoScale});
                            continue;
                        }
                        if(!codepoint)return null;
                        // The JavaFX 8 bridge keeps cumulative widths and
                        // glyph IDs but does not copy per-glyph offsets.
                        runs.push({family:part.family,glyph:codepoint,pen:f(advance)/pangoScale});
                        advance+=xAdvance;
                    }
                }
            }
        }else{
            for(const char of text){
                // The pinned JavaFX fallback face gives both presentation
                // selectors an empty glyph and zero advance in simple runs.
                if(invisibleSimple.test(char)||joinControl.test(char)||variation.test(char))continue;
                const glyph=entry.face.glyphFor(char.codePointAt(0));
                if(!glyph)return null;
                runs.push({family,glyph,pen:advance});
                advance=f(advance+entry.advance(glyph));
            }
        }
    }
    return {runs,width:complex?f(advance)/pangoScale:advance};
}

export function createPrismTextShaper(faces,size) {
    if(!harfBuzz)return ()=>null;
    const fonts=new Map();
    for(const [family,{face,advance}] of faces){
        if(!face)continue;
        const bytes=face.fontBytes;
        const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
        const font=new harfBuzz.Font(new harfBuzz.Face(new harfBuzz.Blob(data),0));
        font.setScale(size*pangoScale,size*pangoScale);
        fonts.set(family,{font,face,advance});
    }
    const buffer=new harfBuzz.Buffer();
    return text=>{
        const needsBidi=rtl.test(text)||bidiFormat.test(text);
        const complex=needsMarkShaping(text)||joinControl.test(text)||needsScriptShaping(text);
        if(!(needsBidi||complex||textControl.test(text))||
            [...text].some(char=>unsupported.test(char)&&!bidiFormat.test(char)&&!joinControl.test(char)&&
                !textControl.test(char)&&!needsScriptShaping(char)))return null;
        const chars=[...text].map(char=>({text:char,script:scripts.find(([,test])=>test.test(char))?.[0]}));
        if(!needsBidi){
            // These controls alone do not trigger the JavaFX shaping path.
            return positionedRun(scriptItems(chars,0,chars.length,true),fonts,buffer,0,complex);
        }
        const {levels,paragraphs}=bidi.getEmbeddingLevels(text,undefined,{resolveBracketPairs:false});
        for(let i=text.length-1;i>=0;i--)
            if(inheritLevel.test(text[i]))levels[i]=levels[i+1]??paragraphs[0].level;
        let index=0;
        for(const char of chars){
            char.level=levels[index];
            index+=char.text.length;
        }
        const groups=[];
        for(let from=0;from<chars.length;){
            const {level}=chars[from];
            let to=from+1;
            while(to<chars.length&&chars[to].level===level)to++;
            // JavaFX resets its complex flag after a level break. Odd
            // levels always shape. Even levels can stay on simple advances.
            const complex=Boolean(level&1)||chars.slice(from===0?from:from+1,to)
                .some(char=>rtl.test(char.text)||needsMarkShaping(char.text)||joinControl.test(char.text)||complexLtrFamily(char.script));
            const run=positionedRun(scriptItems(chars,from,to,complex&&!(level&1)),fonts,buffer,level,complex);
            if(!run)return null;
            groups.push({...run,level});
            from=to;
        }
        // Reverse groups by embedding level (UAX #9 L2). HarfBuzz has
        // already ordered glyphs within each shaped item.
        const maxLevel=groups.reduce((max,run)=>Math.max(max,run.level),0);
        for(let level=maxLevel;level>0;level--){
            for(let from=0;from<groups.length;){
                if(groups[from].level<level){from++;continue;}
                let to=from+1;
                while(to<groups.length&&groups[to].level>=level)to++;
                for(let left=from,right=to-1;left<right;left++,right--){
                    [groups[left],groups[right]]=[groups[right],groups[left]];
                }
                from=to;
            }
        }
        let width=0;
        const runs=[],ranges=[];
        for(const group of groups){
            for(const run of group.runs)runs.push({...run,pen:f(width+run.pen)});
            ranges.push([width,group.width]);
            width=f(width+group.width);
        }
        return {runs,width,ranges};
    };
}
