import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveHero } from './forge/derive';
import { fontsCss } from './render/layout';
import { planCards } from './cards/plan';
import { renderPdf } from './render/pdf';

const usage = `usage:
  steelcards <hero.ds-hero> [-o out.pdf] [--extras] [--only large|small] [--html out.html]
  steelcards derive <hero.ds-hero>      print the computed hero sheet as JSON

  -o        output PDF (default: out/<hero file name>.pdf)
  --extras  add standard maneuvers (small) and common rules (large) cards
  --only    print only the large or only the small cards
  --html    also write the laid-out HTML, for checking in a browser

Print the PDF on US Letter at 100% ("Actual size"), then cut on the crop marks.`;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const jsonReplacer = (_k: string, v: unknown) => {
	if (v instanceof Map) return Object.fromEntries(v);
	if (typeof v === 'string' && v.startsWith('data:image')) return v.slice(0, 40) + '…';
	return v;
};

const main = async () => {
	const args = process.argv.slice(2);
	if (!args.length || args.includes('-h') || args.includes('--help')) {
		console.log(usage);
		return;
	}

	if (args[0] === 'derive') {
		if (!args[1]) throw new Error(usage);
		const d = await deriveHero(fs.readFileSync(args[1], 'utf8'));
		const { hero: _hero, ...sheet } = d.sheet;
		process.stdout.write(JSON.stringify(sheet, jsonReplacer, 2) + '\n');
		return;
	}

	const opt = (name: string) => {
		const i = args.indexOf(name);
		return i >= 0 ? args[i + 1] : undefined;
	};
	const input = args.find((a, i) => !a.startsWith('-') && ![ '-o', '--only', '--html' ].includes(args[i - 1]));
	if (!input) throw new Error(usage);
	const only = opt('--only');
	if (only && only !== 'large' && only !== 'small') throw new Error('--only must be "large" or "small"');
	const out = opt('-o') ?? path.join('out', path.basename(input).replace(/\.[^.]+$/, '') + '.pdf');

	const { hero, sheet } = await deriveHero(fs.readFileSync(input, 'utf8'));
	let cards = planCards(sheet, hero, { extras: args.includes('--extras') });
	if (only) cards = cards.filter(c => c.size === only);

	const fonts = fontsCss(path.join(root, 'vendor/forgesteel'));
	const result = await renderPdf(cards, hero.name, fonts);

	fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
	fs.writeFileSync(out, result.pdf);
	const html = opt('--html');
	if (html) fs.writeFileSync(html, result.html);

	const large = result.cards.filter(c => c.size === 'large').length;
	const small = result.cards.filter(c => c.size === 'small').length;
	console.log(`${out}: ${large} large + ${small} small cards on ${Math.ceil(large / 4) + Math.ceil(small / 9)} Letter sheets`);
	const promoted = result.cards.filter(c => c.promoted).map(c => c.title);
	if (promoted.length) console.log(`moved to a large card (too long for a small one): ${promoted.join(', ')}`);
	if (result.overflowing.length) {
		console.warn(`WARNING: text is cut off on: ${result.overflowing.join(', ')}`);
		process.exitCode = 3;
	}
};

main().catch(e => {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
});
