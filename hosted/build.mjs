import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const path = name => new URL(name, root);
await mkdir(path('dist/server/'), {recursive:true});
await mkdir(path('dist/.openai/'), {recursive:true});
const page = await readFile(path('src/page.mjs'), 'utf8');
const worker = await readFile(path('src/worker.mjs'), 'utf8');
const bundled = worker.replace("import {page} from './page.mjs';", '');
if (bundled === worker) throw Error('The Worker page import changed.');
await writeFile(path('dist/server/index.js'), page + '\n' + bundled);
await copyFile(path('.openai/hosting.json'), path('dist/.openai/hosting.json'));
