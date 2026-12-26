import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({stdin:{contents:"export {Wllama} from '@wllama/wllama'",resolveDir:process.cwd()},bundle:true,format:'esm',outfile:'public/engine.js',minify:true})
await copyFile('node_modules/@wllama/wllama/esm/single-thread/wllama.wasm','public/wllama.wasm')
await copyFile('node_modules/@wllama/wllama/LICENCE','public/wllama-license.txt')
await copyFile('node_modules/@wllama/wllama/esm/multi-thread/wllama.wasm','public/parallel.wasm')
