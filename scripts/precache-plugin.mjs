import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Vite plugin: lists every built file in dist/sw.js, so the whole app works offline after the
 * first visit, and derives the cache name from the content, so it never needs a manual bump.
 */
export function precachePlugin() {
  let outDir = 'dist';
  return {
    name: 'pulsefit-precache',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(outDir, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .filter((name) => name !== 'sw.js')
        .sort();

      const hash = createHash('sha256');
      for (const name of files) hash.update(name).update(readFileSync(join(outDir, name)));

      const swPath = join(outDir, 'sw.js');
      const source = readFileSync(swPath, 'utf8');
      const output = source
        .replace(/^const BUILD_ID = .*$/m, `const BUILD_ID = '${hash.digest('hex').slice(0, 12)}';`)
        .replace(/^const PRECACHE = .*$/m, `const PRECACHE = ${JSON.stringify(files.map((name) => `./${name}`))};`);
      if (output === source) throw new Error('pulsefit-precache: placeholders not found in sw.js');
      writeFileSync(swPath, output);
    },
  };
}
