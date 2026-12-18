// Bundle the upstream raster entry points with their browser loader aliases.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {patchBitmapPlayback} from './ascii-art-playback.mjs';

const [upstream,buildDeps,dest]=process.argv.slice(2);
if(!upstream||!buildDeps||!dest)throw Error('Usage: node build.mjs <upstream-checkout> <npm-prefix> <output>');
const checkout=resolve(upstream);
const require=createRequire(resolve(buildDeps,'package.json'));
const {build}=require('esbuild');
await build({
  absWorkingDir:checkout,
  stdin:{
    contents:"export { convertMetafileToImageData } from './src/emf-converter';\n"+
      "export { setSoftwareCanvasOnly } from './src/emf-canvas-helpers';\n"+
      "export { setBitmapPlaybackX86 } from './src/emf-plus-image-resample';\n",
    resolveDir:checkout,sourcefile:'ascii-art-emfplus-entry.ts',loader:'ts'
  },
  nodePaths:[resolve(buildDeps,'node_modules')],
  bundle:true,format:'esm',platform:'browser',target:'es2022',
  outdir:resolve(dest),entryNames:'render',chunkNames:'chunks/[name]-[hash]',
  splitting:true,minify:true,legalComments:'inline',
  banner:{js:'// emf-converter 5.0.14, Apache-2.0. See bundled LICENSE and THIRD_PARTY_NOTICES.'},
  plugins:[{name:'browser-runtime',setup(b){
    b.onLoad({filter:/emf-(converter|types|record-replay|plus-(replay|text-image-handlers|image-resample|exact-fill))\.ts$/},async args=>({
      contents:patchBitmapPlayback(args.path,await readFile(args.path,'utf8')),
      loader:'ts',
    }));
    b.onResolve({filter:/^\.\/(node-canvas-loader|load-system-fonts)$/},
      ()=>({path:resolve(checkout,'src/browser-runtime.ts')}));
    b.onResolve({filter:/^\.\/replay-data$/},
      ()=>({path:resolve(checkout,'src/browser-replay-data.ts')}));
  }}]
});
const entry=resolve(dest,'render.js');
await writeFile(entry,'// Modified for Ascii Art with the GDI+ Bitmap corrections in ascii-art-playback.mjs.\n'+await readFile(entry,'utf8'));
