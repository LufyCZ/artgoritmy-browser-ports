import { Renderer } from './Renderer.js';

export const finalPreviewWidth = 960;
export const finalPreviewHeight = 720;

export class PreviewUpdater {
  constructor(imageAvailable, busyChanged, failed) {
    this.r = new Renderer(); this.IsBusy = false; this.waiting = null;
    this.ImageAvailable = imageAvailable; this.busyChanged = busyChanged; this.failed = failed;
  }
  UpdateRequested(info) {
    if (this.IsDisabled) return;
    info.Width = 120; info.Height = 90;
    if (this.IsBusy) this.waiting = info;
    else this.RenderPreview(info);
  }
  async RenderPreview(current) {
    this.IsBusy = true; this.busyChanged(true);
    try {
      const bitmap = await this.r.Render(current);
      this.ImageAvailable(bitmap);
      if (this.waiting) {
        const next = this.waiting; this.waiting = null; this.RenderPreview(next);
      } else {
        const sizes = { 120: [240, 180], 240: [360, 270], 360: [480, 360], 480: [finalPreviewWidth, finalPreviewHeight] };
        if (sizes[current.Width]) {
          [current.Width, current.Height] = sizes[current.Width]; this.RenderPreview(current);
        } else { this.IsBusy = false; this.busyChanged(false); }
      }
    } catch (error) { this.IsBusy = false; this.busyChanged(false); this.failed(error); }
  }
}
