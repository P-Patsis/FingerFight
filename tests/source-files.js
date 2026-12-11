import {readdirSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

export function browserModules() {
  return readdirSync(join(root, 'js'), {recursive:true, withFileTypes:true})
    .filter(entry => entry.isFile() && /\.m?js$/.test(entry.name))
    .map(entry => relative(root, join(entry.parentPath, entry.name)));
}
