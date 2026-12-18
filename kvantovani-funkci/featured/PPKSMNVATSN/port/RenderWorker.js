import { unpackExpression } from './Expressions/Transfer.js';
import { Renderer } from './Renderer.js';

const renderer = new Renderer();
let info, quality, progressBatch;

self.onmessage = ({ data: message }) => {
  try {
    if (message.info) {
      info = { ...message.info, Expression: unpackExpression(message.expression) };
      quality = message.quality;
      progressBatch = message.progressBatch;
      return;
    }
    const { first, last } = message;
    const pixels = new Uint8Array((last - first) * info.Height * 3);
    let columns = 0;
    for (const _ of renderer.RenderColumns(info, quality, first, last, pixels)) {
      if (++columns === progressBatch) {
        self.postMessage({ columns });
        columns = 0;
      }
    }
    if (columns) self.postMessage({ columns });
    self.postMessage({ pixels }, [pixels.buffer]);
  } catch (error) {
    self.postMessage({ error: { name: error.name, message: error.message } });
  }
};
