// TProject (Project.cpp / Project.h)
import { f32, Font, Random } from './dotnet.js';
import { TSymbol } from './Symbol.js';
import { FormText } from './FormText.js';
import { FormSetup } from './FormSetup.js';
import { drawDpiPreview, readPreviewPixels } from './bitmap-preview.js';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { jpegWithMetadata } from '../../../../_runtime/gdip-jpeg/Metadata.mjs';
import { windowsFileExtension } from '../../../../_runtime/windows-save-filename.mjs';

export const EnumColorMode = { Normal: 0, Gradient: 1, Random: 2 };
export const EnumLineMode = { Normal: 0, Gradient: 1, Begin: 2 };

export const toArgb = c => ((0xff << 24) | (c.r << 16) | (c.g << 8) | c.b) | 0;
export const argbCss = v => `rgb(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255})`;
const css = c => `rgb(${c.r},${c.g},${c.b})`;

function drawSymbols(context, strokes, x, y, dpi) {
  // The original measures each symbol before replacing the previous Graphics transform.
  let previouslyRotated = false;
  for (const stroke of strokes) {
    for (const symbol of stroke) {
      symbol.Draw(context, x, y, dpi, previouslyRotated);
      previouslyRotated = Boolean(symbol.m_angle);
    }
  }
}

export class TProject {
  // new TProject(width, height)  or  new TProject(bitmapCanvas)
  constructor(a, b) {
    this.m_x = 0; this.m_y = 0;
    if (b !== undefined) {
      if (a === -2147483648 || b === -2147483648) throw new Error('Negating the minimum value of a twos complement number is invalid.');
      this.m_width = Math.abs(a); this.m_height = Math.abs(b);
      if (this.m_width === 0 || this.m_height === 0) throw new Error('Parameter is not valid.');
      const c = this.m_bitmap = document.createElement('canvas');
      c.width = this.m_width; c.height = this.m_height;
      const go = c.getContext('2d');
      go.fillStyle = '#ffffff'; go.fillRect(0, 0, c.width, c.height);   // Clear(Color::White)
    } else {
      this.m_width = Math.abs(a.width); this.m_height = Math.abs(a.height);
      this.m_bitmap = a;
    }
    this.m_previewPixels = null;
    this.m_lastPoint = { X: 0, Y: 0 };
    this.m_lastBrush = 0;
    this.m_font = new Font('Arial', 14);
    this.m_brush = 'rgb(0,0,0)';
    this.m_distance = 10;
    this.m_colorMode = 0; this.m_lineMode = 0; this.m_lineSizeFactor = 1;

    this.m_formText = new FormText();
    this.m_formText.Show();
    this.m_formSetup = new FormSetup(this);

    this.m_font = this.m_formSetup.GetFont();
    this.m_brush = css(this.m_formSetup.GetBrush());
    this.m_distance = this.m_formSetup.GetKerning();

    this.m_colorMode = EnumColorMode.Normal;
    this.m_random = new Random();
    this.m_lineMode = EnumLineMode.Normal;
    this.m_lineSizeFactor = 1;

    this.m_array = [];
    this.m_arrayList = [];
  }

  Close() { this.m_formSetup.Close(); this.m_formText.Close(); }

  Draw(g) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#808080'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);   // Clear(Color::Gray)
    const bitmap = this.m_bitmap;
    const [dpiX,dpiY] = bitmap.metadata?.dpi ?? [96,96];
    if (dpiX === 96 && dpiY === 96) {
      g.drawImage(bitmap,this.m_x,this.m_y);
    } else {
      this.m_previewPixels ??= readPreviewPixels(bitmap);
      drawDpiPreview(g,this.m_previewPixels,bitmap.width,bitmap.height,this.m_x,this.m_y,dpiX,dpiY);
    }
    drawSymbols(g, [this.m_array, ...this.m_arrayList], this.m_x, this.m_y, 96);
  }

  Move(xOffset, yOffset) { this.m_x = (this.m_x + xOffset) | 0; this.m_y = (this.m_y + yOffset) | 0; }

  // The archived default GDI+ JPEG save uses the IJG quality-90 profile.
  async Save(filename) {
    try {
      const {width,height,metadata,straightPixels,initialCanvasPixels,jpegOriginal,jpegIcc}=this.m_bitmap;
      let blob=jpegOriginal;
      if(!blob){
        const {data}=this.m_bitmap.getContext('2d').getImageData(0,0,width,height);
        if(straightPixels){
          // Untouched pixels keep their straight RGB, even under zero alpha.
          for(let i=0;i<data.length;i+=4) if(
            data[i]===initialCanvasPixels[i]&&data[i+1]===initialCanvasPixels[i+1]&&
            data[i+2]===initialCanvasPixels[i+2]&&data[i+3]===initialCanvasPixels[i+3]
          ) {
            data[i]=straightPixels[i];
            data[i+1]=straightPixels[i+1];
            data[i+2]=straightPixels[i+2];
          }
        }
        const jpeg=encodeJpeg({width,height,data},90,{dpi:metadata?.dpi??96});
        blob=jpegWithMetadata(jpeg,metadata?.exif,jpegIcc);
      }
      // The All Files filter permits extensionless names. A typed JPEG blob
      // would make Chromium add its own suffix to those downloads.
      if (!windowsFileExtension(filename)) blob = blob.slice(0, blob.size, 'application/octet-stream');
      const a=document.createElement('a'), url=URL.createObjectURL(blob);
      a.href=url; a.download=filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),5000);
    } catch { throw new Error('A generic error occurred in GDI+.'); }
  }

  ClearArray() { this.m_array.length = 0; }

  WriteArrays() {
    if (this.m_bitmap.indexedPixelFormat) throw new Error('A Graphics object cannot be created from an image that has an indexed pixel format.');
    if (this.m_bitmap.cmykPixelFormat) throw new Error('Out of memory.');
    const bitmap=this.m_bitmap, g=bitmap.getContext('2d');
    const dpiX = bitmap.metadata?.dpi?.[0] ?? 96;
    const snapshot=()=>g.getImageData(0,0,bitmap.width,bitmap.height).data;
    const before=bitmap.jpegOriginal&&this.m_arrayList.some(array=>array.length)?snapshot():null;
    this.m_previewPixels = null;
    drawSymbols(g, this.m_arrayList, 0, 0, dpiX);
    if(before&&snapshot().some((value,i)=>value!==before[i])) bitmap.jpegOriginal=null;
    this.m_arrayList = [];
  }

  AddToArray(x, y) {
    x = (x - this.m_x) | 0;
    y = (y - this.m_y) | 0;
    let angle = 0;
    const size = this.m_array.length;
    if (size > 0) {
      if (size === 1) {
        const last = this.m_array[size - 1];
        angle = f32(-this.GetAngle(last.GetX(), last.GetY(), x, y));
        last.SetAngle(angle);
      } else {
        const last = this.m_array[size - 1], prelast = this.m_array[size - 2];
        const last_angle = f32(-this.GetAngle3(prelast.GetX(), prelast.GetY(), last.GetX(), last.GetY(), x, y));
        last.SetAngle(last_angle);
        angle = f32(-this.GetAngle(last.GetX(), last.GetY(), x, y));
      }
    } else {
      // prvni bod - vse se resetuje
      this.m_lastBrush = toArgb(this.m_formSetup.GetColor());
      this.m_distance = this.m_formSetup.GetKerning();
      this.m_lineSizeFactor = 1;
    }

    const character = this.m_formText.GetCharacterCount() > 0 ? this.m_formText.GetCharacter() : '*';

    let brush = null;
    switch (this.m_colorMode) {
      case EnumColorMode.Normal: brush = this.m_brush; break;
      case EnumColorMode.Gradient:
        brush = argbCss(this.m_lastBrush);
        this.m_lastBrush = (this.m_lastBrush + 5) | 0;
        // int compared with unsigned literal 0xff000000 -> unsigned comparison
        if ((this.m_lastBrush >>> 0) < 0xff000000) this.m_lastBrush = (this.m_lastBrush + 0xff000000) | 0;
        break;
      case EnumColorMode.Random: {
        let val = this.m_random.Next(0x00ffffff);
        val = (val + 0xff000000) | 0;
        brush = argbCss(val);
        break;
      }
      default: brush = this.m_brush; break;
    }

    let font = null;
    switch (this.m_lineMode) {
      case EnumLineMode.Begin:
        if (size < 7) {
          font = new Font(this.m_font.FontFamily, this.m_formSetup.GetFontHeight() * (7 - size));
          this.m_distance = f32((this.m_formSetup.GetFontHeight() * (7 - size)) / 3);
        } else font = this.m_font;
        break;
      case EnumLineMode.Gradient:
        font = new Font(this.m_font.FontFamily, f32(this.m_formSetup.GetFontHeight() * this.m_lineSizeFactor));
        this.m_distance = f32(f32(this.m_formSetup.GetFontHeight() * this.m_lineSizeFactor) / 3);
        this.m_lineSizeFactor = f32(this.m_lineSizeFactor + f32(0.1));
        break;
      default: font = this.m_font; break;
    }

    this.m_array.push(new TSymbol(character, x, y, angle, brush, font));
    this.m_lastPoint = { X: x, Y: y };
  }

  GetOffsetFromLastPoint(x, y) {
    x = (x - this.m_x) | 0; y = (y - this.m_y) | 0;
    const dx = (x - this.m_lastPoint.X) | 0, dy = (y - this.m_lastPoint.Y) | 0;
    return f32(Math.sqrt(f32((Math.imul(dx, dx) + Math.imul(dy, dy)) | 0)));
  }
  GetDistance() { return this.m_distance; }

  GetAngle(x1, y1, x2, y2) {
    const vx = (x2 - x1) | 0, vy = (y1 - y2) | 0;
    return TProject._angle(vx, vy);
  }
  GetAngle3(x1, y1, x2, y2, x3, y3) {
    const vx = ((x2 - x1) + (x3 - x2)) | 0, vy = ((y1 - y2) + (y2 - y3)) | 0;
    return TProject._angle(vx, vy);
  }
  static _angle(vx, vy) {
    const length = f32(Math.sqrt((Math.imul(vx, vx) + Math.imul(vy, vy)) | 0));
    if (length < 0.001) return 0;
    const tmp_x = f32(vx / length);
    let res = f32(Math.acos(tmp_x));
    if (vy < 0) {
      res = f32(2 * Math.PI - res);
      return f32(f32(res * f32(180)) / Math.PI);
    }
    return f32(f32(res * f32(180)) / Math.PI);
  }

  FinishArray() {
    if (this.m_array.length > 0) { this.m_arrayList.push(this.m_array); this.m_array = []; }
  }
  CancelArray() { this.m_array.length = 0; }
  RemoveLastArray() { if (this.m_arrayList.length > 0) this.m_arrayList.pop(); }

  SetBrush(color) { this.m_brush = css(color); }
  SetFont(fnt) { this.m_font = fnt; }
  SetDistance(k) { this.m_distance = f32(k); }
  SetColorMode(m) { this.m_colorMode = m; }
  SetLineMode(m) { this.m_lineMode = m; }
}
