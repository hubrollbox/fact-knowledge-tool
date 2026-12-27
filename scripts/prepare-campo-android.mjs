import { copyFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('dist/index.campo.html');
const target = resolve('dist/index.html');

await access(source);
await copyFile(source, target);
console.log('Prepared dedicated FKT Campo Android web entry.');
