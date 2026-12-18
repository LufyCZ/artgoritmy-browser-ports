// Based on Qt 4.8.1 qcosmeticstroker.cpp, Copyright (C) 2012 Nokia Corporation.
// License terms are included in grayraster-source/.
import {splitCubic} from './qbezier.mjs';
// Qt 4.8 QCosmeticStroker's aliased line path (including dropout control).
export class QCosmeticStroker {
  constructor(width,height,drawPixel,pattern=null,dashOffset=0){
    this.width=width;this.height=height;this.drawPixel=drawPixel;
    if(pattern?.length&&pattern.length<=1024){
      const lengths=pattern.map(v=>Math.trunc(Math.max(1,Math.min(65536,v*64))));
      const partial=values=>{let total=0;return values.map(value=>total+=value);};
      this.pattern=partial(lengths);this.reversePattern=partial(lengths.reverse());
      this.patternLength=this.pattern.at(-1);this.patternOffset=Math.trunc(dashOffset*64);
    }
    this.lastPixel={x:-1,y:-1};this.lastDir=4;this.lastAxisAligned=false;
  }
  clipLine(x1,y1,x2,y2){
    const xmin=-1,xmax=this.width+1,ymin=-1,ymax=this.height+1;
    const clipped=()=>{this.lastPixel.x=-1;return null;};
    if(x1<xmin){if(x2<=xmin)return clipped();y1+=(y2-y1)/(x2-x1)*(xmin-x1);x1=xmin;}
    else if(x1>xmax){if(x2>=xmax)return clipped();y1+=(y2-y1)/(x2-x1)*(xmax-x1);x1=xmax;}
    if(x2<xmin){this.lastPixel.x=-1;y2+=(y2-y1)/(x2-x1)*(xmin-x2);x2=xmin;}
    else if(x2>xmax){this.lastPixel.x=-1;y2+=(y2-y1)/(x2-x1)*(xmax-x2);x2=xmax;}
    if(y1<ymin){if(y2<=ymin)return clipped();x1+=(x2-x1)/(y2-y1)*(ymin-y1);y1=ymin;}
    else if(y1>ymax){if(y2>=ymax)return clipped();x1+=(x2-x1)/(y2-y1)*(ymax-y1);y1=ymax;}
    if(y2<ymin){this.lastPixel.x=-1;x2+=(x2-x1)/(y2-y1)*(ymin-y2);y2=ymin;}
    else if(y2>ymax){this.lastPixel.x=-1;x2+=(x2-x1)/(y2-y1)*(ymax-y2);y2=ymax;}
    return [x1,y1,x2,y2];
  }
  stroke(rx1,ry1,rx2,ry2,caps,calculateLast=false){
    const clipped=this.clipLine(rx1,ry1,rx2,ry2);if(!clipped)return false;
    // Bundled Qt 4.8.1 rounds by 32, then floors the major axis (later Qt uses different rules).
    let [x1,y1,x2,y2]=clipped.map(v=>Math.trunc(v*64)+32);
    const dx=Math.abs(x2-x1),dy=Math.abs(y2-y1),vertical=dx<dy;
    // The horizontal branch is the vertical branch with exchanged axes and direction masks.
    if(!vertical){[x1,y1]=[y1,x1];[x2,y2]=[y2,x2];if(!dx)return true;}
    let dir=vertical?1:4,swapped=false,last={...this.lastPixel};
    if(y1>y2){swapped=true;[y1,y2]=[y2,y1];[x1,x2]=[x2,x1];caps=((caps&1)<<1)|((caps&2)>>1);dir=vertical?2:8;}
    const xinc=Math.trunc((x2-x1)*65536/(y2-y1));let x=x1<<10;
    if(!calculateLast){
      if((this.lastDir^(vertical?3:12))===dir)caps|=swapped?2:1;
      if(caps&1){y1-=32;x-=xinc>>1;}if(caps&2)y2+=32;
    }
    let y=y1>>6,ys=y2>>6;
    if(y!==ys){
      x+=(Math.imul((y<<6)+32-y1,xinc))>>6;
      let first=vertical?{x:x>>16,y}:{x:y,y:x>>16};
      last=vertical?{x:(x+Math.imul(ys-y-1,xinc))>>16,y:ys-1}:{x:ys-1,y:(x+Math.imul(ys-y-1,xinc))>>16};
      if(swapped)[first,last]=[last,first];
      const axisAligned=Math.abs(xinc)<(1<<14);
      if(!calculateLast&&this.lastPixel.x>=0){
        if(first.x===this.lastPixel.x&&first.y===this.lastPixel.y){if(swapped)--ys;else{++y;x+=xinc;}}
        else if(this.lastDir!==dir&&((axisAligned&&this.lastAxisAligned&&this.lastPixel.x!==first.x&&this.lastPixel.y!==first.y)||Math.abs(this.lastPixel.x-first.x)>1||Math.abs(this.lastPixel.y-first.y)>1)){
          if(swapped)++ys;else{--y;x-=xinc;}
        }
      }
      this.lastDir=dir;this.lastAxisAligned=axisAligned;
      let pattern,index=0,offset;
      if(!calculateLast&&this.patternLength){
        pattern=swapped?this.reversePattern:this.pattern;
        const length=this.patternLength,delta=(ys-y)*64;
        offset=swapped?length-this.patternOffset-delta+32:this.patternOffset+32;
        offset=((offset%length)+length)%length;
        while(index<pattern.length-1&&offset>=pattern[index])index++;
        this.patternOffset=(this.patternOffset+delta)%length;
      }
      if(!calculateLast)do{
        const px=vertical?x>>16:y,py=vertical?y:x>>16;
        if((!pattern||((index+(swapped?0:1))&1))&&px>=0&&px<this.width&&py>=0&&py<this.height)this.drawPixel(px,py);
        if(pattern){
          offset+=64;
          if(offset>=pattern[index])index=(index+1)%pattern.length;
          offset%=this.patternLength;
        }
        x=(x+xinc)|0;
      }while(++y<ys);
    }
    this.lastPixel=last;return true;
  }
  renderCubicSubdivision(points,level,caps){
    const [a,b,c,d]=points,dx=a.x-d.x,dy=a.y-d.y,len=.25*(Math.abs(dx)+Math.abs(dy));
    if(level&&(Math.abs(dx*(d.y-b.y)-dy*(d.x-b.x))>=len||Math.abs(dx*(d.y-c.y)-dy*(d.x-c.x))>=len)){
      const [left,right]=splitCubic(points);this.renderCubicSubdivision(left,level-1,caps&1);this.renderCubicSubdivision(right,level-1,caps&2);return;
    }
    this.stroke(a.x,a.y,d.x,d.y,caps);
  }
  drawPath(points,drawCaps){
    const closed=points[0].x===points[3].x&&points[0].y===points[3].y;
    if(closed)this.stroke(points[2].x,points[2].y,points[3].x,points[3].y,0,true);
    this.renderCubicSubdivision(points,6,!closed&&drawCaps?3:0);
  }
}

// Qt's antialiased solid cosmetic pen. Each subdivided
// segment blends its own coverage, including the shared end of two segments.
export class QAntialiasedCosmeticStroker extends QCosmeticStroker {
  stroke(x1,y1,x2,y2,caps=0){
    const clipped=this.clipLine(x1,y1,x2,y2);
    if(!clipped)return;
    let [minor1,major1,minor2,major2]=clipped.map(value=>Math.trunc(value*64));
    const vertical=Math.abs(minor2-minor1)<Math.abs(major2-major1);
    if(!vertical){
      [minor1,major1]=[major1,minor1];
      [minor2,major2]=[major2,minor2];
    }
    if(major1===major2)return;
    if(major1>major2){
      [minor1,minor2]=[minor2,minor1];
      [major1,major2]=[major2,major1];
      caps=((caps&1)<<1)|((caps&2)>>1);
    }
    const increment=Math.trunc((minor2-minor1)*65536/(major2-major1));
    let position=((minor1-32)<<10)-(((major1&63)-32)*increment>>6);
    if(caps&1){major1-=32;position-=increment>>1;}
    if(caps&2)major2+=32;
    const paint=(minor,major,coverage)=>{
      const [x,y]=vertical?[minor,major]:[major,minor];
      if(x>=0&&x<this.width&&y>=0&&y<this.height&&coverage)this.drawPixel(x,y,coverage);
    };
    for(let major=major1>>6;major<=major2>>6;major++,position+=increment){
      const pixel=major*64;
      const length=Math.min(major2,pixel+64)-Math.max(major1,pixel);
      const weight=(position>>8)&255;
      paint(position>>16,major,(255-weight)*length>>6);
      paint((position>>16)+1,major,weight*length>>6);
    }
  }
}
