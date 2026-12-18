import {promoteImplicitIntegers} from './GLSLCompat.js';
import {preprocessGLSL} from './GLSLPreprocessor.js';

export class GLSLSrcSplatter {
  constructor(template) {
    this.mTemplate = template;
    this.mMarkValues = Object.fromEntries(['DIRECTIVE', 'COORD_DIRECTIVE', 'INPUT_DIRECTIVE', 'SRC', 'ORB'].map(k => [k, '']));
  }
  setMarkValue(mark, value) { this.mMarkValues[mark] = value; }
  appendMarkValue(mark, value) { this.mMarkValues[mark] += value; }
  src() {
    let result = this.mTemplate;
    for (const [mark, value] of Object.entries(this.mMarkValues)) result = result.split(`#${mark}#`).join(value);
    return result;
  }
}

export function processInput(src, text, functionType) {
  if (!text.length) { src.setMarkValue('INPUT_DIRECTIVE', ''); return; }
  src.setMarkValue('INPUT_DIRECTIVE', `#define ${['SIMPLE', 'ORBIT', 'ADVANCED'][functionType]}`);
  if (functionType !== 1) { src.setMarkValue('SRC', text); return; }
  let first = true, orbSrc = '', pos1 = 0, pos2;
  while ((pos2 = text.indexOf('\n', pos1 + 1)) !== -1) {
    if (first) { src.setMarkValue('SRC', text.slice(pos1, pos2)); first = false; }
    else orbSrc += `orb = length(val - ${text.slice(pos1, pos2)});\npst = orb < pst ? orb : pst;\n`;
    pos1 = pos2;
  }
  if (first) src.setMarkValue('SRC', text.slice(pos1));
  else {
    orbSrc += `orb = length(val - ${text.slice(pos1)});\npst = orb < pst ? orb : pst;\n`;
    src.setMarkValue('ORB', orbSrc);
  }
}

// One-row textures preserve desktop 1D clamp/filter rules. Helpers evaluate arguments once.
function adaptColorSampler(source) {
  const helpers = new Map(), calls=[];
  promoteImplicitIntegers(source,(name,args,token)=>{
    if(!/^[iu]?sampler1D$/.test(args[0]?.type||'') || !/^(?:texture(?:Proj)?(?:Lod|Grad)?(?:Offset)?|texelFetch(?:Offset)?|textureSize)$/.test(name))return;
    const helper=`qt_1d_${name}`;helpers.set(name,helper);calls.push({start:token.start,end:token.end,name,helper});
  });
  // Rewrite inner calls first. An outer offset call must see the rewritten
  // arguments, and ESSL requires its offset to remain a constant expression.
  for(const call of calls.sort((a,b)=>b.start-a.start)) {
    source=call.name.endsWith('Offset')?inlineOffset(source,call):
      source.slice(0,call.start)+call.helper+source.slice(call.end);
  }
  const definitions = {
    texture: ['float u','vec2(u,0.5)'],
    textureLod: ['float u,float lod','vec2(u,0.5),lod'],
    textureGrad: ['float u,float dx,float dy','vec2(u,0.5),vec2(dx,0.0),vec2(dy,0.0)'],
    texelFetch: ['int u,int lod','ivec2(u,0),lod'],
  };
  let header='precision highp sampler2D;\nprecision highp isampler2D;\nprecision highp usampler2D;\n';
  // The original RGBA8 palette sampler rounds filtered results in its
  // normalized byte space before drawing to the half-float framebuffer.
  header+='vec4 qt_rgba8_sample(vec4 c){return floor(c * 255.0 + 0.5) / 255.0;}\n';
  header+='ivec4 qt_rgba8_sample(ivec4 c){return c;}\nuvec4 qt_rgba8_sample(uvec4 c){return c;}\n';
  const sampled=(name,expression)=>name.startsWith('texture')&&name!=='textureSize'?`qt_rgba8_sample(${expression})`:expression;
  for(const [name,helper]of helpers) {
    if(name.endsWith('Offset'))continue;
    if(name==='textureSize') { for(const prefix of ['','i','u'])header+=`int ${helper}(${prefix}sampler2D s,int lod){return textureSize(s,lod).x;}\n`;continue; }
    if(name.includes('Proj')) {
      const base=name.replace('Proj',''),def=definitions[base];if(!def)continue;
      for(const size of [2,4]) for(const [prefix,result]of [['','vec4'],['i','ivec4'],['u','uvec4']]) {
        const params=def[0].replace('float u',`vec${size} u`),coord=size===2?'y':'w';
        const args=def[1].replace('vec2(u,0.5)',`vec2(u.x/u.${coord},0.5)`);
        header+=`${result} ${helper}(${prefix}sampler2D s,${params}){return ${sampled(base,`${base}(s,${args})`)};}\n`;
      }
    } else {
      const def=definitions[name];if(!def)continue;
      for(const [prefix,result]of [['','vec4'],['i','ivec4'],['u','uvec4']]) {
        header+=`${result} ${helper}(${prefix}sampler2D s,${def[0]}){return ${sampled(name,`${name}(s,${def[1]})`)};}\n`;
      }
    }
    if(['texture','textureProj'].includes(name)) {
      const base=name.replace('Proj',''),def=definitions[base];
      if(!name.includes('Proj')) header+=`vec4 ${helper}(sampler2D s,${def[0]},float bias){return ${sampled(base,`${base}(s,${def[1]},bias)`)};}\n`;
      else for(const size of [2,4]){
        const args=def[1].replace('vec2(u,0.5)',`vec2(u.x/u.${size===2?'y':'w'},0.5)`);
        header+=`vec4 ${helper}(sampler2D s,${def[0].replace('float u',`vec${size} u`)},float bias){return ${sampled(base,`${base}(s,${args},bias)`)};}\n`;
      }
    }
  }
  if([...helpers.keys()].some(name=>name.includes('Proj')&&name.endsWith('Offset'))) header+='\nvec3 qt_1d_projection(vec2 u){return vec3(u.x,0.5*u.y,u.y); }\nvec3 qt_1d_projection(vec4 u){return vec3(u.x,0.5*u.w,u.w); }\n';
  source=source.replace(/\b([iu]?)sampler1D\b/g,'$1sampler2D');
  return source.replace(/(precision highp int;)/,`$1\n${header}`);
}
function inlineOffset(source,{start:callStart,end:callEnd,name}) {
  let depth=0,start=source.indexOf('(',callEnd)+1,end=start;
  const args=[];
  for(;end<source.length;end++) {
    const ch=source[end];
    if(ch==='('||ch==='[')depth++;
    else if(ch===')'||ch===']'){if(!depth){args.push(source.slice(start,end));break;}depth--;}
    else if(ch===','&&!depth){args.push(source.slice(start,end));start=end+1;}
  }
  const fetch=name.startsWith('texelFetch');
  args[1]=name.includes('Proj')?`qt_1d_projection(${args[1]})`:`${fetch?'ivec2':'vec2'}(${args[1]},${fetch?'0':'0.5'})`;
  const offset=name.includes('Grad')?4:name.includes('Lod')||fetch?3:2;
  args[offset]=`ivec2(${args[offset]},0)`;
  if(name.includes('Grad')){args[2]=`vec2(${args[2]},0.0)`;args[3]=`vec2(${args[3]},0.0)`;}
  const sample=`${name}(${args.join(',')})`;
  return source.slice(0,callStart)+(fetch?sample:`qt_rgba8_sample(${sample})`)+source.slice(end+1);
}
export function webGLSource(source) {
  // ANGLE warns about the template's constant divide by zero. The original
  // rejects any compiler log, so encode the same +infinity without division.
  source = source.replace(
    /(#elif defined\(ORBIT\)\r?\n    float orb = 0\.0;\r?\n    \/\/ Start with largest possible number = infinity!\r?\n    float pst = )1\.0 \/ 0\.0;/,
    '$1uintBitsToFloat(0x7f800000u);'
  );
  source=preprocessGLSL(source);
  source=source.replace(/#version\s+330\s+core/, '#version 300 es\nprecision highp float;\nprecision highp int;')
    .replace(/(^|[^\w.])(\d+\.\d*(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+|\.\d+(?:[eE][+-]?\d+)?)[fF]\b/g,'$1$2');
  if(/\bgl_Position\b/.test(source)) {
    source=source.replace('precision highp int;','precision highp int;\nflat out int qt_primitive;')
      .replace(/(void\s+main\s*\(\s*\)\s*{)/,'$1 qt_primitive=gl_VertexID/3;');
  } else if(/\bgl_PrimitiveID\b/.test(source)) {
    source=source.replace('precision highp int;','precision highp int;\nflat in int qt_primitive;').replace(/\bgl_PrimitiveID\b/g,'qt_primitive');
  }
  let noise='';
  for(const name of new Set(source.match(/\bnoise[1234]\b/g)||[])) {
    const result=name==='noise1'?'float':'vec'+name.at(-1);
    source=source.replace(new RegExp('\\b'+name+'\\b','g'),'qt_desktop_'+name);
    // shortcut: legacy noise follows Mesa's zero result; replace if a target driver supplies nonzero noise.
    for(const arg of ['float','vec2','vec3','vec4'])noise+=`${result} qt_desktop_${name}(${arg} p){return ${result}(0.0); }\n`;
  }
  source=source.replace('precision highp int;',`precision highp int;\n${noise}`);
  return adaptColorSampler(promoteImplicitIntegers(source));
}
