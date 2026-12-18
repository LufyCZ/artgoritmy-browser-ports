import { decodeQtBmp } from './bmp.js';
import { decodeQtPng } from './png.js';
import { decodePnm, decodeXbm, decodeXpm } from './text-images.js';

// QImage::pixel returns the stored RGB even if the image's alpha is zero.
// Drawing to a 2D canvas premultiplies the source, losing those channels.
let context;

function straightPixels(bitmap) {
    if (context === undefined) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        context = canvas.getContext("webgl2");
    }
    const gl = context;
    if (!gl || gl.isContextLost()) return null;
    const { width, height } = bitmap;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (width > max || height > max) return null;

    const texture = gl.createTexture();
    const frame = gl.createFramebuffer();
    try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // ImageBitmap retains the options given at creation, including
        // premultiplyAlpha:"none". Upload and read back without a draw pass.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
        const data = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return gl.getError() === gl.NO_ERROR ? data : null;
    } finally {
        gl.deleteFramebuffer(frame);
        gl.deleteTexture(texture);
    }
}

export async function decodeImage(file) {
    const magic = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const starts = (...signature) => signature.every((n, i) => magic[i] === n);
    const bmpSignature = starts(0x42, 0x4d);
    const pngSignature = starts(0x89, 80, 78, 71, 13, 10, 26, 10);
    // The distributed Qt has only its built-in readers. It does not ship a
    // JPEG plugin, even though the application's Open filter mentions JPEG.
    const suffix = file.name?.match(/\.([^.]+)$/)?.[1].toLowerCase();
    const named = { bmp: 'bmp', png: 'png', pbm: 'pnm', pgm: 'pnm', ppm: 'pnm', xbm: 'xbm', xpm: 'xpm' };
    const format = Object.hasOwn(named, suffix) ? named[suffix]
        : bmpSignature ? 'bmp' : pngSignature ? 'png'
        : starts(80) && magic[1] >= 49 && magic[1] <= 54 ? 'pnm'
        : starts(47, 42, 32, 88, 80, 77) ? 'xpm'
        : starts(35, 100, 101, 102, 105, 110, 101) ? 'xbm' : null;
    if (format === 'bmp' && bmpSignature) {
        const bmp = decodeQtBmp(new Uint8Array(await file.arrayBuffer()));
        if (bmp) return bmp;
    } else {
        const reader = { pnm: decodePnm, xbm: decodeXbm, xpm: decodeXpm }[format];
        const decoder = format === 'png' && pngSignature ? decodeQtPng : reader;
        const result = decoder && await decoder(new Uint8Array(await file.arrayBuffer()));
        if (result) return result;
        throw Error('Unsupported or invalid Qt image');
    }
    const bitmap = await createImageBitmap(file, {
        premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: "none",
    });
    const { width, height } = bitmap;
    try {
        let data = straightPixels(bitmap);
        if (!data) {
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const g = canvas.getContext("2d", { willReadFrequently: true });
            g.drawImage(bitmap, 0, 0);
            data = g.getImageData(0, 0, width, height).data;
        }
        return { width, height, data };
    } finally {
        bitmap.close();
    }
}
