import { packExpression } from './Expressions/Transfer.js';
import { DotNetError } from './Numeric.js';

export function startWorkerRender(info, quality, data, report) {
  if (typeof Worker !== 'function') return null;
  const { Width: width, Height: height, Expression, ...settings } = info;
  const samples = width * height * quality * quality;
  const count = Math.min(8, globalThis.navigator?.hardwareConcurrency || 1, width, Math.ceil(samples / 4000000));
  if (!(count >= 2)) return null;

  let expression;
  try { expression = packExpression(Expression); }
  catch { return null; }

  // Each worker keeps at most one stripe of the image in flight.
  const stripeWidth = Math.max(1, Math.min(64, Math.floor(8 * 1024 * 1024 / (height * 3))));
  const progressBatch = Math.max(1, Math.floor(width / (count * 100)));
  const workers = [];
  let next = 0, active = count, settled = false, cancel;
  const result = new Promise((resolve, reject) => {
    const finish = (rendered, error) => {
      if (settled) return;
      settled = true;
      for (const worker of workers) worker.terminate();
      if (error) reject(error);
      else resolve(rendered);
    };
    cancel = () => finish(false);
    try {
      for (let i = 0; i < count; i++) {
        const worker = new Worker(new URL('./RenderWorker.js', import.meta.url), { type: 'module' });
        workers.push(worker);
        let first, last;
        const sendStripe = () => {
          if (next === width) {
            if (--active === 0) finish(true);
            return;
          }
          first = next;
          last = Math.min(width, first + stripeWidth);
          next = last;
          worker.postMessage({ first, last });
        };
        worker.onerror = worker.onmessageerror = event => {
          event.preventDefault();
          finish(false);
        };
        worker.onmessage = ({ data: message }) => {
          if (settled) return;
          try {
            if (message.error) {
              finish(false, new DotNetError(message.error.name, message.error.message));
            } else if (message.columns) {
              report(message.columns);
            } else {
              const stride = (last - first) * 3;
              for (let row = 0; row < height; row++) {
                data.set(message.pixels.subarray(row * stride, (row + 1) * stride), (row * width + first) * 3);
              }
              sendStripe();
            }
          } catch (error) {
            finish(false, error);
          }
        };
        worker.postMessage({ info: { ...settings, Width: width, Height: height }, expression, quality, progressBatch });
        sendStripe();
      }
    } catch {
      finish(false);
    }
  });
  return { cancel, result };
}
