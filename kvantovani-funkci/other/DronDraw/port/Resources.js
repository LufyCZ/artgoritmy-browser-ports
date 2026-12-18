export const resources = new URL('../app/src/DronDraw/Resources/', import.meta.url);
// The WinForms editor uses its serialized ImageList, not the loose PNGs.
export const targets = Object.fromEntries(['red_u','green_s','blue_u','yellow_s'].map(
    key => [key, new URL(`./target-icons/${key}.png`, import.meta.url).href]
));
async function loadImage(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
}

export async function loadResources() {
    const [lock] = await Promise.all([
        loadImage(new URL('lock.png',resources)),
        ...Object.values(targets).map(loadImage)
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = lock.naturalWidth;
    canvas.height = lock.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(lock,0,0);
    const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
    const alpha = new Uint8Array(canvas.width*canvas.height);
    for (let i=0; i<alpha.length; i++) alpha[i] = pixels[4*i+3];
    return {alpha,width:canvas.width};
}
