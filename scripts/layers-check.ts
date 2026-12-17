/**
 * Keeps the dependency rule (docs/architecture.md, "Coding principles"): src/core imports only other core files and
 * the few small packages listed here, never three.js, the DOM layers (app, studio, play…) or src/three. Runs as part
 * of `npm run typecheck`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const CORE = resolve('src/core');
/** Packages the core may use: small, framework-free, and fine in Node and in a browser worker. */
const PACKAGES = new Set(['fflate']);

// `import … from`, `export … from`, `import '…'` and `import('…')`. TypeScript 7 has no scanner to call from here.
const IMPORTS = [/^\s*(?:import|export)\s+[\w*\s{},$]+?\s+from\s*['"]([^'"]+)['"]/gm, /^\s*import\s*['"]([^'"]+)['"]/gm, /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g];

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});

const problems: string[] = [];
for (const file of files(CORE)) {
  const code = readFileSync(file, 'utf8');
  for (const [, spec] of IMPORTS.flatMap((pattern) => [...code.matchAll(pattern)])) {
    const where = relative(process.cwd(), file);
    if (spec.startsWith('.')) {
      const target = resolve(dirname(file), spec);
      if (target !== CORE && !target.startsWith(CORE + '/')) problems.push(`${where} imports ${spec}, outside src/core`);
    } else if (!PACKAGES.has(spec.split('/')[0])) problems.push(`${where} imports ${spec}, which the core doesn't use`);
  }
}
if (problems.length) {
  console.error(`The core must stand alone (see "Coding principles" in docs/architecture.md):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`layers: ${files(CORE).length} core files import only core files and ${[...PACKAGES].join(', ')}`);
