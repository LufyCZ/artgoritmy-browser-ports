const choice = document.querySelector('#bundle');
const folderChoice = document.querySelector('#folder');
const status = document.querySelector('#status');
const openPort = document.querySelector('#open-port');
const forget = document.querySelector('#forget');
const app = new URL('./', location.href);
const root = new URL('../../../', app);
const response = await fetch(new URL('bundle.json', app));
if (!response.ok) throw new Error('Could not read the resource list.');
const bundle = await response.json();
const cacheName = 'artgoritmy-assets:' + app.pathname;
const marker = new URL('.assets-ready', app);
const types = {
    bmp: 'image/bmp', css: 'text/css', gif: 'image/gif', htm: 'text/html',
    html: 'text/html', ico: 'image/x-icon', jpeg: 'image/jpeg', jpg: 'image/jpeg',
    png: 'image/png', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff',
};

function update(ready) {
    choice.disabled = false;
    folderChoice.disabled = false;
    openPort.hidden = !ready;
    forget.hidden = !ready;
    status.textContent = ready ? 'The browser port is ready.' : 'Choose the downloaded ZIP or unpacked folder to start.';
}

async function unpack(input, entry) {
    const source = input.slice(entry.offset, entry.offset + entry.compressedSize);
    if (!entry.deflated) return source;
    const reader = source.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = [];
    let size = 0;
    try {
        for (;;) {
            const {done, value} = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > entry.size) throw new Error('Unexpected resource size in the ZIP.');
            parts.push(value);
        }
    } finally {
        await reader.cancel();
    }
    if (size !== entry.size) throw new Error('Unexpected resource size in the ZIP.');
    return new Blob(parts);
}

async function sha256(file) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function saveResources(read) {
    const cache = await caches.open(cacheName);
    for (const entry of bundle.files) {
        const bytes = await read(entry);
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
    await cache.put(marker, new Response(bundle.sha256));
}

async function importBundle(file) {
    if (file.size !== bundle.size) throw new Error('Choose the original ZIP listed above.');
    if (await sha256(file) !== bundle.sha256) {
        throw new Error('This ZIP differs from the original. Try selecting its unpacked folder.');
    }
    await saveResources(entry => unpack(file, entry));
}

async function importFolder(files) {
    const byPath = new Map(Array.from(files, file => [file.webkitRelativePath.split('/').slice(1).join('/'), file]));
    const verified = new Map();
    for (const entry of bundle.files) {
        const path = entry.paths[0].slice('app/'.length);
        const file = byPath.get(path);
        if (!file || file.size !== entry.size || await sha256(file) !== entry.sha256) {
            throw new Error('Choose the extracted folder containing ' + path + ' from the original distribution.');
        }
        verified.set(entry, file);
    }
    await saveResources(entry => verified.get(entry));
}

try {
    await navigator.serviceWorker.register(new URL('assets-worker.js', root));
    await navigator.serviceWorker.ready;
    const existing = await (await caches.open(cacheName)).match(marker);
    update(existing ? await existing.text() === bundle.sha256 : false);
} catch {
    status.textContent = 'Local resources need HTTPS and a browser with service workers enabled.';
}

for (const [input, read] of [[choice, files => importBundle(files[0])], [folderChoice, importFolder]]) {
    input.addEventListener('change', async () => {
        if (!input.files.length) return;
        choice.disabled = true;
        folderChoice.disabled = true;
        openPort.hidden = true;
        forget.hidden = true;
        status.textContent = 'Checking the files and preparing resources…';
        try {
            await read(input.files);
            location.assign('tool.html');
        } catch (error) {
            const existing = await (await caches.open(cacheName)).match(marker);
            update(existing ? await existing.text() === bundle.sha256 : false);
            status.textContent = error.message || 'The resource import failed.';
        } finally {
            input.value = '';
        }
    });
}

forget.addEventListener('click', async () => {
    await caches.delete(cacheName);
    update(false);
});
