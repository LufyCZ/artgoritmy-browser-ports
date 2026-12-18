/* fdlibm asin, translated from https://netlib.org/fdlibm/e_asin.c
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Developed at SunSoft, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this software is freely
 * granted, provided that this notice is preserved.
 */
const words=new DataView(new ArrayBuffer(8));
export function asin(x) {
  words.setFloat64(0,x);const hx=words.getInt32(0),ix=hx&0x7fffffff;
  const hi=1.57079632679489655800,lo=6.12323399573676603587e-17,quarter=7.85398163397448278999e-1;
  if(ix>=0x3ff00000) {
    if(((ix-0x3ff00000)|words.getUint32(4))===0)return x*hi+x*lo;
    return NaN;
  }
  if(ix<0x3e400000)return x;
  const t=ix<0x3fe00000?x*x:(1-Math.abs(x))*0.5;
  let p=t*(1.66666666666666657415e-1+t*(-3.25565818622400915405e-1+t*(2.01212532134862925881e-1+t*(-4.00555345006794114027e-2+t*(7.91534994289814532176e-4+t*3.47933107596021167570e-5)))));
  let q=1+t*(-2.40339491173441421878+t*(2.02094576023350569471+t*(-6.88283971605453293030e-1+t*7.70381505559019352791e-2)));
  if(ix<0x3fe00000)return x+x*(p/q);
  const s=Math.sqrt(t);let result;
  if(ix>=0x3fef3333)result=hi-(2*(s+s*(p/q))-lo);
  else {
    words.setFloat64(0,s);words.setUint32(4,0);const w=words.getFloat64(0),c=(t-w*w)/(s+w),r=p/q;
    p=2*s*r-(lo-2*c);q=quarter-2*w;result=quarter-(p-q);
  }
  return hx>0?result:-result;
}
// Java 7/8 operation order; combining the constants changes boundary pixels.
export function toDegrees(x) { return x*180/Math.PI; }
