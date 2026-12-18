// The numeric and pointer channels of the Java 8 Swing color models.

export const models={
    HSV:{labels:['Hue','Saturation','Value','Transparency'],max:[360,100,100,100],defaults:[null,1,1]},
    HSL:{labels:['Hue','Saturation','Lightness','Transparency'],max:[360,100,100,100],defaults:[null,1,.5]},
    RGB:{labels:['Red','Green','Blue','Alpha'],max:[255,255,255,255],defaults:[0,0,0]},
    CMYK:{labels:['Cyan','Magenta','Yellow','Black','Alpha'],max:[255,255,255,255,255],defaults:[0,0,0]}
};

const f=Math.fround;
const sub=(x,y)=>f(x-y), add=(x,y)=>f(x+y), mul=(x,y)=>f(x*y), div=(x,y)=>f(x/y);
export const shownValue=(space,channel,value)=>Math.trunc(mul(value,models[space].max[channel]));

export function colorToModel(space,rgba){
    const [r,g,b,a]=rgba.map(v=>div(v,255));
    if(space==='RGB')return [r,g,b,a];
    const high=Math.max(r,g,b),low=Math.min(r,g,b);
    if(space==='CMYK')return [
        ...[r,g,b].map(v=>high>0?sub(1,div(v,high)):0),sub(1,high),a
    ];
    const chroma=sub(high,low),sum=add(high,low);
    let hue=0;
    if(chroma>0){
        if(high===r){
            hue=div(sub(g,b),chroma);
            if(hue<0)hue=add(hue,6);
        }else if(high===g)hue=add(2,div(sub(b,r),chroma));
        else hue=add(4,div(sub(r,g),chroma));
        hue=div(hue,6);
    }
    const hsv=space==='HSV';
    const scale=hsv?high:sum>1?sub(2,sum):sum;
    return [hue,chroma>0?div(chroma,scale):0,hsv?high:div(sum,2),sub(1,a)];
}

function hsv(h,s,v){
    const n=Math.trunc(h),fraction=sub(h,n);
    const low=mul(v,sub(1,s));
    const fall=mul(v,sub(1,mul(s,fraction)));
    const rise=mul(v,sub(1,mul(s,sub(1,fraction))));
    switch(n){
        case 0:return [v,rise,low];
        case 1:return [fall,v,low];
        case 2:return [low,v,rise];
        case 3:return [low,fall,v];
        case 4:return [rise,low,v];
        default:return [v,low,fall];
    }
}
function hsl(h,s,l){
    const high=add(l,mul(s,l>.5?sub(1,l):l));
    const low=sub(mul(l,2),high),chroma=sub(high,low);
    const ramp=t=>t<1?add(low,mul(chroma,t)):t<3?high:t<4?add(low,mul(chroma,sub(4,t))):low;
    return [ramp(h<4?add(h,2):sub(h,4)),ramp(h),ramp(h<2?add(h,4):sub(h,2))];
}
function channels(space,values){
    const [x,y,z,t,a]=values;
    if(space==='RGB')return values;
    if(space==='CMYK')return [
        ...[x,y,z].map(v=>sub(sub(add(1,mul(v,t)),t),v)),a
    ];
    const h=x<1?mul(x,6):0;
    // The last raster row can accumulate a value just below zero.
    return [...(y<=0?[z,z,z]:space==='HSV'?hsv(h,y,z):hsl(h,y,z)),sub(1,t)];
}
export function modelRGBA(space,values){
    // Unlike java.awt.Color.HSBtoRGB, the chooser truncates its float channels.
    return channels(space,values).map(v=>Math.max(0,Math.min(255,Math.trunc(mul(255,v)))));
}
export const planeAxes=axis=>[axis===0?1:0,axis===2?1:2];
