// Bundles our TypeScript entry points together with the Forge Steel rules code
// (vendor/forgesteel/src, imported through its "@/" alias) into dist/.
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const forgeSrc = path.join(root, 'vendor/forgesteel/src');

const browserOnly = /^(dompurify|modern-screenshot|html2canvas|jspdf)$/;
const uuidPkg = /^uuid$/;

const forgeAlias = {
	name: 'forgesteel-alias',
	setup(b) {
		b.onResolve({ filter: /^@\// }, args => ({
			path: resolveTs(path.join(forgeSrc, args.path.slice(2)))
		}));
		b.onResolve({ filter: uuidPkg }, () => ({ path: 'uuid', namespace: 'uuid-stub' }));
		b.onLoad({ filter: /.*/, namespace: 'uuid-stub' }, () => ({
			contents: 'import { randomUUID } from "node:crypto"; export const v4 = () => randomUUID();',
			loader: 'js'
		}));
		// Browser-only libraries used by Forge Steel's export/screenshot helpers.
		b.onResolve({ filter: browserOnly }, args => ({ path: args.path, namespace: 'browser-stub' }));
		b.onLoad({ filter: /.*/, namespace: 'browser-stub' }, () => ({
			contents: 'const s = { sanitize: x => x }; export default s; export const domToImage = () => { throw new Error("browser only"); };',
			loader: 'js'
		}));
	}
};

import fs from 'node:fs';
function resolveTs(p) {
	for (const ext of [ '', '.ts', '.tsx', '/index.ts', '/index.tsx' ]) {
		if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) return p + ext;
	}
	return p;
}

await build({
	entryPoints: { cli: path.join(root, 'src/cli.ts'), lib: path.join(root, 'src/lib.ts') },
	outdir: path.join(root, 'dist'),
	bundle: true,
	platform: 'node',
	format: 'esm',
	target: 'node24',
	sourcemap: true,
	splitting: false,
	external: [ 'playwright', 'playwright-core' ],
	define: { 'import.meta.hot': 'undefined' },
	plugins: [ forgeAlias ],
	// Icons are kept (as data URLs) so card templates can reuse them; raster art and styles are dropped.
	loader: { '.svg': 'dataurl', '.png': 'empty', '.jpg': 'empty', '.jpeg': 'empty', '.webp': 'empty', '.gif': 'empty', '.mp3': 'empty', '.css': 'empty', '.scss': 'empty' },
	logLevel: 'warning',
	banner: { js: 'import { createRequire as __cr } from "module"; const require = __cr(import.meta.url);' }
});
