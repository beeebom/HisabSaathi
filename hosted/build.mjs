import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const path = name => new URL(name, root);
await mkdir(path('dist/server/'), {recursive:true});
await mkdir(path('dist/.openai/'), {recursive:true});
const page = await readFile(path('src/page.mjs'), 'utf8');
const demo = await readFile(path('src/demo.mjs'), 'utf8');
const worker = await readFile(path('src/worker.mjs'), 'utf8');
const bundled = worker.replace("import {page} from './page.mjs';", '')
  .replace("import {demoPage} from './demo.mjs';", '');
if (bundled.includes(" from './")) throw Error('A Worker import is missing from the bundle.');
await writeFile(path('dist/server/index.js'), page + '\n' + demo + '\n' + bundled);
await copyFile(path('.openai/hosting.json'), path('dist/.openai/hosting.json'));
