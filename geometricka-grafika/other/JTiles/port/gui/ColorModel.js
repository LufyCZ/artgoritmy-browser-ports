// javax.swing.colorchooser.ColorModel{,HSV,HSL,CMYK}, including float casts and truncation.
import {f,int} from '../Java.js';
function hue(r,g,b,max,min){let h=f(max-min);if(h>0){if(max===r){h=f(f(g-b)/h);if(h<0)h=f(h+6);}else if(max===g)h=f(2+f(f(b-r)/h));else h=f(4+f(f(r-g)/h));h=f(h/6);}return h;}
export function fromColor(type,c){const a=[f(((c>>16)&255)/255),f(((c>>8)&255)/255),f((c&255)/255),f((c>>>24)/255)];if(type==='RGB')return a;const [r,g,b,alpha]=a,max=Math.max(r,g,b),min=Math.min(r,g,b),delta=f(max-min);
  if(type==='CMYK')return [max>0?f(1-f(r/max)):0,max>0?f(1-f(g/max)):0,max>0?f(1-f(b/max)):0,f(1-max),alpha];
  if(type==='HSV')return [hue(r,g,b,max,min),delta>0?f(delta/max):delta,max,f(1-alpha)];
  const sum=f(max+min);return [hue(r,g,b,max,min),delta>0?f(delta/(sum>1?f(2-sum):sum)):delta,f(sum/2),f(1-alpha)];
}
export function toColor(type,values){let [r,g,b,a]=values.map(f);if(type==='CMYK'){const [c,m,y,k,alpha]=values;r=f(f(f(1+f(c*k))-k)-c);g=f(f(f(1+f(m*k))-k)-m);b=f(f(f(1+f(y*k))-k)-y);a=alpha;}
  else if(type==='HSV'){let h=r,s=g,v=b;a=f(1-a);r=g=b=v;if(s>0){h=h<1?f(h*6):0;const i=int(h),frac=f(h-f(i)),low=f(v*f(1-s)),up=f(v*f(1-f(s*f(1-frac)))),down=f(v*f(1-f(s*frac)));switch(i){case 0:g=up;b=low;break;case 1:r=down;b=low;break;case 2:r=low;b=up;break;case 3:r=low;g=down;break;case 4:r=up;g=low;break;case 5:g=low;b=down;break;}}}
  else if(type==='HSL'){let h=r,s=g,l=b;a=f(1-a);if(s>0){h=h<1?f(h*6):0;const hi=f(l+f(s*(l>0.5?f(1-l):l))),lo=f(f(2*l)-hi),norm=t=>t<1?f(lo+f(f(hi-lo)*t)):t<3?hi:t<4?f(lo+f(f(hi-lo)*f(4-t))):lo;r=norm(h<4?f(h+2):f(h-4));g=norm(h);b=norm(h<2?f(h+4):f(h-2));}else r=g=b=l;}
  return (int(f(255*b))|(int(f(255*g))<<8)|(int(f(255*r))<<16)|(int(f(255*a))<<24))|0;
}
export const modelLabels={HSV:['Hue','Saturation','Value','Transparency'],HSL:['Hue','Saturation','Lightness','Transparency'],RGB:['Red','Green','Blue','Alpha'],CMYK:['Cyan','Magenta','Yellow','Black','Alpha']};
export const maximum=(type,i)=>(type==='HSV'||type==='HSL')?(i===0?360:100):255;
