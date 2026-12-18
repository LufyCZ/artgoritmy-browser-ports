// Persistent-cache layout of Quantizer's bundled Windows x64 Q16-HDRI build.
import {storeZip} from './ZipStore.js';

export function encodeMpc(data,width,height,filename) {
  const name=filename.split(/[\\/]/).at(-1);
  const title=name.slice(0,name.lastIndexOf('.'));
  const header='id=MagickCache\nmagick-signature=2802473250\n'+
    'class=DirectClass  colors=0  alpha-trait=Blend\nnumber-channels=4  number-meta-channels=0\n'+
    `columns=${width}  rows=${height} depth=16\n`+'colorspace=sRGB\n'+
    'rendering-intent=Perceptual\ngamma=0.454545\n'+
    'red-primary=0.64,0.33  green-primary=0.3,0.6  blue-primary=0.15,0.06\n'+
    'white-point=0.3127,0.329\n\f\n:\x1a';
  const cache=new Uint8Array(data.length*4);
  const samples=new DataView(cache.buffer);
  for (let i=0; i<data.length; i++) samples.setFloat32(i*4,data[i]*257,true);
  return storeZip([
    {name,bytes:new TextEncoder().encode(header)},
    {name:title+'.cache',bytes:cache},
  ]);
}
