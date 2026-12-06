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

	it('cards are exactly 5.25x4 and 2.5x3.5 inches, 4 large or 9 small per sheet, inside a 0.25in margin', () => {
		const faces = [ ...result.html.matchAll(/class="slot" style="left:([\d.]+)in;top:([\d.]+)in;width:([\d.]+)in;height:([\d.]+)in"><div class="face" style="width:([\d.]+)in;height:([\d.]+)in;([^"]*)"/g) ]
			.map((m: string[]) => ({ slot: m.slice(1, 5).map(Number), face: [ +m[5], +m[6] ], rotated: m[7].includes('rotate(90deg)') }));
		expect(faces.length).toBe(result.cards.length);
		for (const { slot: [ x, y, w, h ], face, rotated } of faces) {
			expect([ [ 5.25, 4 ], [ 2.5, 3.5 ] ]).toContainEqual(face);
			// A large card is turned a quarter turn into a 4 x 5.25 slot
			const large = face[0] === 5.25;
			expect(rotated).toBe(large);
			expect([ w, h ]).toEqual(large ? [ 4, 5.25 ] : face);
			expect(x).toBeGreaterThanOrEqual(0.25 - 1e-9);
			expect(y).toBeGreaterThanOrEqual(0.25 - 1e-9);
			expect(x + w).toBeLessThanOrEqual(8.25 + 1e-9);
			expect(y + h).toBeLessThanOrEqual(10.75 + 1e-9);
		}
		const sheets = result.html.split('<section class="sheet">').slice(1)
			.map((sh: string) => (sh.match(/class="slot"/g) ?? []).length);
		const large = result.cards.filter((c: { size: string }) => c.size === 'large').length;
		const small = result.cards.length - large;
		expect(sheets).toHaveLength(Math.ceil(large / 4) + Math.ceil(small / 9));
		expect(Math.max(...sheets)).toBeLessThanOrEqual(9);
	});

	it('projects card: real entries at full size, blank entries fill the rest', () => {
		expect(result.fits.find((f: { id: string }) => f.id === 'projects').fontPt).toBe(lib.BASE_PT.large);
		const card = result.html.split('<div class="card ').find((c: string) => c.includes('data-id="projects"'));
		expect((card.match(/class="proj filler"/g) ?? []).length).toBeGreaterThan(0);
		expect((card.match(/class="proj"/g) ?? []).length).toBe(2);
	});

	it('every card corner has a horizontal and a vertical cut mark, including between cards', () => {
		for (const sheet of result.html.split('<section class="sheet">').slice(1)) {
			const lines = [ ...sheet.matchAll(/<line x1="([-\d.e]+)" y1="([-\d.e]+)" x2="([-\d.e]+)" y2="([-\d.e]+)"\s*(?:\/>|><\/line>)/g) ]
				.map((m: string[]) => m.slice(1, 5).map(Number));
			expect(lines.length, 'crop mark lines parsed').toBeGreaterThan(0);
			const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
			const between = (v: number, a: number, b: number) => v >= Math.min(a, b) - 1e-6 && v <= Math.max(a, b) + 1e-6;
			// A mark "covers" a corner if it lies on the corner's cut line and passes through the corner
			const horizontalAt = (x: number, y: number) => lines.some(([ xa, ya, xb, yb ]) => near(ya, y) && near(yb, y) && between(x, xa, xb));
			const verticalAt = (x: number, y: number) => lines.some(([ xa, ya, xb, yb ]) => near(xa, x) && near(xb, x) && between(y, ya, yb));
			const slots = [ ...sheet.matchAll(/class="slot" style="left:([\d.]+)in;top:([\d.]+)in;width:([\d.]+)in;height:([\d.]+)in"/g) ]
				.map((m: string[]) => m.slice(1, 5).map(Number));
			expect(slots.length).toBeGreaterThan(0);
			for (const [ x, y, w, h ] of slots) {
				for (const [ cx, cy ] of [ [ x, y ], [ x + w, y ], [ x, y + h ], [ x + w, y + h ] ]) {
					expect(horizontalAt(cx, cy), `horizontal mark at (${cx}, ${cy})`).toBe(true);
					expect(verticalAt(cx, cy), `vertical mark at (${cx}, ${cy})`).toBe(true);
				}
			}
		}
	});

	it('large cards that can be split stay at a readable size', () => {
		const large = new Set(result.cards.filter((c: { size: string, blocks?: unknown[] }) => c.size === 'large' && (c.blocks?.length ?? 0) > 1).map((c: { id: string }) => c.id));
		for (const f of result.fits) if (large.has(f.id)) expect(f.fontPt, f.id).toBeGreaterThanOrEqual(7);
	});
});

describe('skills card', () => {
	it('lists every skill, with exactly the known ones filled', () => {
		const card = lib.planCards(derived.sheet, derived.hero, { extras: false }).find((c: { id: string }) => c.id === 'skills');
		const html = card.blocks.join('');
		const all = [ ...derived.sheet.allSkills.values() ].flat() as string[];
		expect(all.length).toBeGreaterThan(50);
		for (const k of all) expect(html).toContain(`${derived.sheet.skills.includes(k) ? '◆' : '◇'} ${k}<`);
		const known = [ ...html.matchAll(/<li class="known">◆ ([^<]+)</g) ].map(m => m[1]).sort();
		expect(known).toEqual([ 'Alertness', 'Blacksmithing', 'Climb', 'Empathize', 'Intimidate', 'Jewelry', 'Monsters', 'Strategy', 'Track' ]);
	});
});

describe('hero card', () => {
	it('has 15 victory diamonds with the current victories filled, and write-over values in grey', async () => {
		const json = JSON.parse(fs.readFileSync(heroFile, 'utf8'));
		json.state.victories = 3;
		const d = await lib.deriveHero(JSON.stringify(json));
		const hero = lib.planCards(d.sheet, d.hero, { extras: false }).find((c: { id: string }) => c.id === 'hero');
		expect((hero.body.match(/class="dia[ "]/g) ?? []).length).toBe(15);
		expect((hero.body.match(/class="dia on"/g) ?? []).length).toBe(3);
		for (const label of [ 'Wealth', 'Renown', 'XP' ]) {
			expect(hero.body).toMatch(new RegExp(`class="box pencil"><div class="box-v">\\d+</div><div class="box-l">${label}<`));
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
