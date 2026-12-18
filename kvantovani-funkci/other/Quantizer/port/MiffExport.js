// Quantizer gives ImageMagick 7.0.6-7 a straight sRGB framebuffer.
// The MIFF writer keeps direct RGBA even when it could use grayscale or
// an opaque format. There are no profiles or filename/date properties.
// ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
export function encodeMiff(data,width,height) {
  const header='id=ImageMagick  version=1.0\n'+
    'class=DirectClass  colors=0  alpha-trait=Blend\nmatte=True\n'+
    `columns=${width}  rows=${height}  depth=16\n`+
    'colorspace=sRGB\nrendering-intent=Perceptual\ngamma=0.454545\n'+
    'red-primary=0.64,0.33  green-primary=0.3,0.6  blue-primary=0.15,0.06\n'+
    'white-point=0.3127,0.329\n\x0c\n:\x1a';
  const pixels=new Uint8Array(data.length*2);
  for (let i=0;i<data.length;i++) pixels[2*i]=pixels[2*i+1]=data[i];
  return new Blob([header,pixels],{type:'image/x-miff'});
}
