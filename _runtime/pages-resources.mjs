const status = document.querySelector('#status');
const retry = document.querySelector('#retry');
const app = new URL('./', location.href);
const root = new URL('../../../', app);
const cacheName = 'artgoritmy-assets:' + app.pathname;
const marker = new URL('.assets-ready', app);
const types = {
    bmp: 'image/bmp', css: 'text/css', gif: 'image/gif', htm: 'text/html',
    html: 'text/html', ico: 'image/x-icon', jpeg: 'image/jpeg', jpg: 'image/jpeg',
    png: 'image/png', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff',
};

async function readRange(source, start, end) {
    if (start === end) return new Blob();
    const response = await fetch(source, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: {Range: `bytes=${start}-${end - 1}`},
    });
    if (response.status !== 206) throw new Error('The university download could not send the requested data.');
    const data = await response.blob();
    if (data.size !== end - start) throw new Error('The download returned an unexpected amount of data.');
    return data;
}

async function unpack(input, entry) {
    if (!entry.deflated) {
        if (input.size !== entry.size) throw new Error('Unexpected resource size.');
        return input;
    }

    const reader = input.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = [];
    let size = 0;
    try {
        for (;;) {
            const {done, value} = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > entry.size) throw new Error('Unexpected resource size.');
            parts.push(value);
        }
    } finally {
        await reader.cancel();
    }
    if (size !== entry.size) throw new Error('Unexpected resource size.');
    return new Blob(parts);
}

async function verify(bytes, expected) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await bytes.arrayBuffer()));
    const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (hex !== expected) throw new Error('The runtime data no longer matches the original release.');
}

async function saveRange(cache, source, range) {
    const response = await readRange(source, range.start, range.end);
    for (const entry of range.files) {
        const offset = entry.offset - range.start;
        const bytes = await unpack(response.slice(offset, offset + entry.compressedSize), entry);
        await verify(bytes, entry.sha256);
        const headers = {
            'Content-Type': types[entry.extension] || 'application/octet-stream',
            'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
            'X-Content-Type-Options': 'nosniff',
        };
        for (const path of entry.paths) {
            const url = new URL(path.split('/').map(encodeURIComponent).join('/'), app);
            await cache.put(url, new Response(bytes, {headers}));
        }
    }
}

async function prepare() {
    await navigator.serviceWorker.register(new URL('assets-worker.js', root));
    await navigator.serviceWorker.ready;
    const response = await fetch(new URL('bundle.json', app), {cache: 'no-cache'});
    if (!response.ok) throw new Error('Could not read the resource list.');
    const bundle = await response.json();
    const cache = await caches.open(cacheName);
    const existing = await cache.match(marker);
    if (!existing || await existing.text() !== bundle.revision) {
        const pending = bundle.ranges.slice();
        const workers = Array.from({length: Math.min(4, pending.length)}, async () => {
            while (pending.length) await saveRange(cache, bundle.source, pending.shift());
        });
        await Promise.all(workers);
        await cache.put(marker, new Response(bundle.revision));
    }
    location.replace('tool.html');
}

retry.addEventListener('click', () => location.reload());
try {
    await prepare();
} catch (error) {
    status.textContent = `Could not load the runtime data. ${error.message}`;
    retry.hidden = false;
}
