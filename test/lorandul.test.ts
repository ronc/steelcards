// Checks steelcards against the sample hero and the sheet forgesteel.net printed for it
// (data/lorandul.pdf). Every expected number below is read off that PDF.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Built by `npm run build:derive` (the test script runs it first).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Lib = any;
const root = path.resolve(__dirname, '..');
const heroFile = path.join(root, 'data/lorandul.ds-hero');

let lib: Lib;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let derived: any;

beforeAll(async () => {
	lib = await import(path.join(root, 'dist/lib.js'));
	derived = await lib.deriveHero(fs.readFileSync(heroFile, 'utf8'));
});

const ability = (name: string) => derived.sheet.abilities.find((a: { name: string }) => a.name === name);
const tiers = (name: string) => {
	const roll = ability(name).sections.find((s: unknown) => typeof s !== 'string');
	return [ roll.rollT1Effect, roll.rollT2Effect, roll.rollT3Effect ];
};

describe('derived values match the Forge Steel sheet', () => {
	it('stamina and recoveries', () => {
		const s = derived.sheet;
		expect(s.stamina).toMatchObject({ max: 54, windedAt: 27, deadAt: -27 });
		expect(s.recoveries).toMatchObject({ max: 10, value: 18 });
	});

	it('characteristics, movement and potency', () => {
		const s = derived.sheet;
		expect([ s.might, s.agility, s.reason, s.intuition, s.presence ]).toEqual([ 2, 1, 2, -1, 1 ]);
		expect([ s.size, s.speed, s.disengage, s.stability ]).toEqual([ '1M', '7', 1, 1 ]);
		expect([ s.potencyWeak, s.potencyAverage, s.potencyStrong ]).toEqual([ 0, 1, 2 ]);
		expect(s.saveTarget).toBe(6);
	});

	it('kit modifiers', () => {
		const s = derived.sheet;
		expect(s.modifierName).toBe('Pugilist & Shining Armor');
		expect([ s.modifierSpeed, s.modifierStamina, s.modifierStability ]).toEqual([ 2, 12, 1 ]);
		expect([ s.modifierMeleeDamageT1, s.modifierMeleeDamageT2, s.modifierMeleeDamageT3 ]).toEqual([ 2, 2, 2 ]);
	});

	it('ability tier damage includes characteristic and kit bonus', () => {
		expect(tiers('Let\'s Dance')).toEqual([ '6 damage', '9 damage; slide 1', '11 damage; slide 2' ]);
		expect(tiers('Protective Attack')).toEqual([ '7 damage', '10 damage', '13 damage' ]);
		expect(tiers('Melee Free Strike')).toEqual([ '6 damage', '9 damage', '11 damage' ]);
		expect(tiers('Ranged Free Strike')).toEqual([ '4 damage', '6 damage', '8 damage' ]);
	});

	it('heroic ability costs', () => {
		expect(ability('Mark: Trigger').cost).toBe(1);
		expect(ability('Squad! Forward!').cost).toBe(3);
		expect(ability('Targets of Opportunity').cost).toBe(5);
	});
});

describe('card plan', () => {
	it('gives every ability, consumable and title its own small card', () => {
		const cards = lib.planCards(derived.sheet, derived.hero, { extras: false });
		const small = cards.filter((c: { size: string }) => c.size === 'small').map((c: { title: string }) => c.title);
		expect(small).toEqual(expect.arrayContaining([
			'Let\'s Dance', 'Protective Attack', '“Strike Now!”', 'Mark', 'Squad! Forward!', 'Now!',
			'Targets of Opportunity', 'Goaded', 'Overwatch', 'Mark: Trigger', 'Melee Free Strike', 'Ranged Free Strike',
			'Catapult Dust (×2)', 'Local Hero'
		]));
		expect(small).toHaveLength(14);
	});

	it('puts reference material on large cards', () => {
		const cards = lib.planCards(derived.sheet, derived.hero, { extras: false });
		const large = cards.filter((c: { size: string }) => c.size === 'large').map((c: { id: string }) => c.id);
		expect(large).toEqual([ 'hero', 'combat', 'class-features', 'ancestry', 'background', 'skills',
			'item-ea1c6a4a-d4d1-4995-973a-554be95a42f0', 'projects', 'your-turn' ]);
	});
});

describe('printed layout', () => {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let result: any;
	beforeAll(async () => {
		const cards = lib.planCards(derived.sheet, derived.hero, { extras: true });
		result = await lib.renderPdf(cards, derived.hero.name, lib.fontsCss(path.join(root, 'vendor/forgesteel')));
	}, 120_000);

	it('no card has text cut off', () => {
		expect(result.overflowing).toEqual([]);
		for (const f of result.fits) expect(f.fontPt).toBeGreaterThanOrEqual(lib.MIN_PT);
	});

	it('every page is US Letter (612 x 792 pt)', () => {
		const pdf = result.pdf.toString('latin1');
		const boxes = [ ...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g) ].map(m => [ +m[1], +m[2] ]);
		expect(boxes.length).toBeGreaterThan(0);
		for (const [ w, h ] of boxes) {
			expect(w).toBeCloseTo(612, 0);
			expect(h).toBeCloseTo(792, 0);
		}
	});

	it('card slots are exactly 6x4 and 2.5x3.5 inches and stay on the page', () => {
		const slots = [ ...result.html.matchAll(/class="slot" style="left:([\d.]+)in;top:([\d.]+)in;width:([\d.]+)in;height:([\d.]+)in"/g) ]
			.map((m: string[]) => m.slice(1).map(Number));
		expect(slots.length).toBe(result.cards.length);
		for (const [ x, y, w, h ] of slots) {
			expect([ [ 6, 4 ], [ 2.5, 3.5 ] ]).toContainEqual([ w, h ]);
			expect(x).toBeGreaterThanOrEqual(0.25);
			expect(y).toBeGreaterThanOrEqual(0.25);
			expect(x + w).toBeLessThanOrEqual(8.25);
			expect(y + h).toBeLessThanOrEqual(10.75);
		}
	});
});

describe('every sample hero in data/ renders', () => {
	const heroes = fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.ds-hero'));
	it.each(heroes)('%s: all cards fit, no raw markup leaks', async file => {
		const d = await lib.deriveHero(fs.readFileSync(path.join(root, 'data', file), 'utf8'));
		const cards = lib.planCards(d.sheet, d.hero, { extras: false });
		const r = await lib.renderPdf(cards, d.hero.name, lib.fontsCss(path.join(root, 'vendor/forgesteel')));
		expect(r.overflowing).toEqual([]);
		// No paragraph is printed twice on the same card
		for (const chunk of r.html.split('<div class="card ').slice(1)) {
			const id = /data-id="([^"]+)"/.exec(chunk)?.[1];
			const paras = [ ...chunk.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g) ]
				.map(m => m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
				.filter(t => t.length >= 40);
			const dupes = paras.filter((t, i) => paras.indexOf(t) !== i);
			expect(dupes, `repeated text on card ${id}`).toEqual([]);
		}
		// Markdown or potency syntax that wasn't converted would show up as literal characters
		const text = r.html.replace(/<[^>]+>/g, ' ');
		expect(text).not.toMatch(/\*\*|`|\]\(|%0D%0A/);
	}, 120_000);
});
