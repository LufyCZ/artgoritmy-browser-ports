import { MSVCRTRandom, imageToBitmap, Blit, encodeCharset, decodeChar } from './common.mjs';

// Canvas.cpp. RGB memory DCs stay separate from the browser's premultiplied canvas.
export class Canvas {
  constructor(owner, data, text, random = new MSVCRTRandom()) {
    this.owner = owner;
    this.data = data;
    this.text = text;
    this.random = random;
    this.img_bmp = this.src_bmp = this.dst_bmp = null;
    this.img_dc = this.src_dc = this.dst_dc = null;
  }

  OnPaint(generation = this.data) {
    if (this.data.is_loaded_image) {
      this.img_dc = this.img_bmp;
      this.src_dc = this.src_bmp;
      this.dst_dc = this.dst_bmp;
      this.PaintImage();
      this.data.is_loaded_image = false;
    } else if (this.data.is_gen_image) {
      try { this.PaintGeneratedImage(generation); }
      finally { this.data.is_gen_image = false; }
    } else {
      this.owner?.present(this.dst_dc);
    }
  }

  PaintImage() { this.owner?.present(this.img_dc); }

  PaintGeneratedImage(data = this.data) {
    if (!this.src_dc) throw new Error('Invalid bitmap');
    const size = this.src_dc;
    Blit(this.dst_dc, this.src_dc);

    const charset = encodeCharset(data.charset,data.ansiCodePage);
    const charset_length = charset.length;
    // In the original this returns after the copy, before clearing/blitting the display.
    if (charset_length === 0) return;
    const f = { ...data.font };

    for (let i = 0; i < data.num_chars; i++) {
      const char_pos = this.random.rand() % charset_length;
      f.pointSize = data.font.pointSize + this.random.rand() % (data.random_enl + 1);
      const metrics = this.text.SetFont(f);
      const chh = metrics.height;
      const chw = metrics.width;
      const x = this.random.rand() % (size.width + chw + chw) - chw;
      const y = this.random.rand() % (size.height + chh + chh) - chh;

      let col;
      if (data.color_force) {
        col = data.font_color;
      } else {
        col = this.GetAvgColor(x, y, chw, chh);
        if (!col) continue;
      }
      this.text.DrawText(this.dst_dc, decodeChar(charset[char_pos], f.encoding), x, y, col);
    }
    this.owner?.present(this.dst_dc);
  }

  GetAvgColor(x, y, width, height) {
    const size = this.img_dc;
    let red = 0, green = 0, blue = 0, count = 0;
    const x_step = (width >> 4) + 1;
    const y_step = (height >> 4) + 1;
    for (let i = 0; i < width; i += x_step) {
      const pos_x = x + i;
      if (pos_x < 0 || pos_x >= size.width) continue;
      for (let j = 0; j < height; j += y_step) {
        const pos_y = y + j;
        if (pos_y < 0 || pos_y >= size.height) continue;
        const pos = 3 * (pos_y * size.width + pos_x);
        red = (red + size.pixels[pos]) >>> 0;
        green = (green + size.pixels[pos + 1]) >>> 0;
        blue = (blue + size.pixels[pos + 2]) >>> 0;
        count = (count + 1) >>> 0;
      }
    }
    if (count === 0) return false;
    return [Math.trunc(red / count) & 255, Math.trunc(green / count) & 255, Math.trunc(blue / count) & 255];
  }

  LoadImage(image) {
    this.img_bmp = imageToBitmap(image);
    this.src_bmp = imageToBitmap(image);
    this.dst_bmp = imageToBitmap(image);
    this.OnPaint();
  }

  Keep() {
    if (!this.src_dc || !this.dst_dc) throw new Error('Invalid bitmap');
    Blit(this.src_dc, this.dst_dc);
  }
}
