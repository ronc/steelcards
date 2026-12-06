// Decides which cards a hero gets and what goes on each one.
// Large cards (6x4" landscape) hold reference material; small cards (2.5x3.5" portrait)
// hold one thing you use: an ability, a consumable, a title.
import { AbilitySheet, PowerRollSection } from '@/models/classic-sheets/ability-sheet';
import { HeroSheet, ItemSheet } from '@/models/classic-sheets/hero-sheet';
import { ConditionType } from '@/enums/condition-type';
import { Feature } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Hero } from '@/models/hero';
import { RulesData } from '@/data/rules-data';
import { Title } from '@/models/title';
import { esc, md, mdInline, sign } from '../render/text';
import { featureHtml } from '../render/features';

import distanceIcon from '@/assets/icons/distance.svg';
import targetIcon from '@/assets/icons/target.svg';
import t1Icon from '@/assets/icons/power-roll-t1.svg';
import t2Icon from '@/assets/icons/power-roll-t2.svg';
import t3Icon from '@/assets/icons/power-roll-t3.svg';

export type CardSize = 'large' | 'small';

export interface Card {
	id: string;
	size: CardSize;
	title: string;
	// Small label above the title, e.g. "SIGNATURE ABILITY"
	kicker?: string;
	// Colour family: main | maneuver | triggered | free-strike | move | neutral
	accent: string;
	cost?: number;
	// Large flowing cards: independent blocks that can be split across continuation cards.
	blocks?: string[];
	// Fixed-layout cards: the whole body.
	body?: string;
	// Body layouts, space-separated (each becomes a layout-<name> class)
	layout?: string;
	// "1/2", "2/2" when a card's blocks were split
	part?: string;
	// Set when a small card was too full and moved to a large card
	promoted?: boolean;
}

export interface PlanOptions {
	extras: boolean;
}

// #region helpers

const accentFor = (actionType?: string): string => {
	const t = (actionType ?? '').toLowerCase();
	if (t.includes('free strike')) return 'free-strike';
	if (t.includes('trigger')) return 'triggered';
	if (t.includes('maneuver')) return 'maneuver';
	if (t.includes('main')) return 'main';
	if (t.includes('move')) return 'move';
	return 'neutral';
};

const img = (src: string, cls: string, alt = '') => `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}">`;

const section = (title: string, inner: string) =>
	inner ? `<section class="blk"><h3>${esc(title)}</h3>${inner}</section>` : '';

const writeIn = (label: string, value = '', cls = '') =>
	`<div class="box ${cls}"><div class="box-v">${value}</div><div class="box-l">${esc(label)}</div></div>`;

const rollTiers = (s: PowerRollSection) => `
	<div class="roll">
		<div class="roll-h">Power Roll ${esc(s.rollPower?.startsWith('+') || s.rollPower?.startsWith('-') ? s.rollPower : `+ ${s.rollPower ?? ''}`)}</div>
		<div class="tier">${img(t1Icon, 'tier-i', '≤11')}<span>${mdInline(s.rollT1Effect)}</span></div>
		<div class="tier">${img(t2Icon, 'tier-i', '12-16')}<span>${mdInline(s.rollT2Effect)}</span></div>
		<div class="tier">${img(t3Icon, 'tier-i', '17+')}<span>${mdInline(s.rollT3Effect)}</span></div>
	</div>`;

// #endregion

// #region small cards

const abilityBody = (a: AbilitySheet): string => {
	const sections = a.sections.map((s, i) => {
		if (typeof s === 'string') {
			// The first plain-text section after the header is the ability's Effect
			const text = s.trim();
			const isFirstText = a.sections.findIndex(x => typeof x === 'string') === i;
			const labelled = isFirstText && !text.startsWith('**') && !text.startsWith('#') ? `**Effect:** ${text}` : text;
			return `<div class="a-sec">${md(labelled)}</div>`;
		}
		return rollTiers(s);
	}).join('');

	return `
		${a.description ? `<div class="flavor">${mdInline(a.description)}</div>` : ''}
		<div class="a-meta">
			<div class="row"><span>${esc(a.keywords || '—')}</span><span class="act">${esc(a.actionType ?? '')}</span></div>
			<div class="row"><span>${img(distanceIcon, 'ico')}${esc(a.distance ?? '')}</span><span>${img(targetIcon, 'ico')}${esc(a.target ?? '')}</span></div>
		</div>
		${a.trigger ? `<div class="a-sec">${md(`**Trigger:** ${a.trigger}`)}</div>` : ''}
		${(a.qualifiers ?? []).length ? `<div class="a-sec qual">${esc(a.qualifiers!.join(', '))}</div>` : ''}
		${sections}`;
};

const abilityCard = (a: AbilitySheet): Card => ({
	id: `ability-${a.id}`,
	size: 'small',
	title: a.name,
	kicker: a.abilityType,
	accent: accentFor(a.actionType),
	cost: a.cost > 0 ? a.cost : undefined,
	body: abilityBody(a),
	layout: 'ability'
});

// An item's text, without repeats. When an item has no effect of its own, Forge Steel uses
// the item's own feature (id === item.id) as the effect, and that feature begins with the
// item description. Forge Steel's inventory card hides that feature (inventory-card.tsx);
// we do the same, and print the description once, as flavour.
const itemText = (i: ItemSheet) => {
	const description = (i.item.description ?? '').trim();
	let effect = (i.effect || i.item.effect || '').trim();
	if (description && effect.startsWith(description)) effect = effect.slice(description.length).trim();
	const features = (i.features ?? []).filter(f => f.id !== i.item.id);
	return { description, effect, features };
};

const consumableCard = (i: ItemSheet): Card => {
	const t = itemText(i);
	const uses = Math.max(1, i.item.count ?? 1);
	return {
		id: `item-${i.id}`,
		size: 'small',
		title: i.item.name + (uses > 1 ? ` (×${uses})` : ''),
		kicker: i.item.type,
		accent: 'neutral',
		layout: 'item',
		body: `
			<div class="a-meta"><div class="row"><span>${esc(i.item.keywords.join(', '))}</span><span class="uses">${'◇'.repeat(Math.min(uses, 12))}</span></div></div>
			${t.description ? `<div class="flavor">${mdInline(t.description)}</div>` : ''}
			${md(t.effect)}
			${t.features.map(f => featureHtml(f as never)).join('')}`
	};
};

const titleCard = (t: Title, hero: Hero): Card => {
	const chosen = t.features.filter(f => f.id === t.selectedFeatureID);
	const shown = chosen.length ? chosen : t.features;
	return {
		id: `title-${t.id}`,
		size: 'small',
		title: t.name,
		kicker: `Title · Echelon ${t.echelon}`,
		accent: 'neutral',
		layout: 'item',
		body: `
			${t.description ? `<div class="flavor">${mdInline(t.description)}</div>` : ''}
			${t.prerequisites ? `<div class="a-sec">${md(`**Prerequisite:** ${t.prerequisites}`)}</div>` : ''}
			${shown.map(f => `<div class="title-feature"><div class="f-title">${esc(f.name)}</div>${f.description ? md(f.description) : featureHtml(f as never, hero)}</div>`).join('')}`
	};
};

// #endregion

// #region large cards

const characteristicsRow = (s: HeroSheet) => {
	const ch: [string, number | undefined][] = [
		[ 'Might', s.might ], [ 'Agility', s.agility ], [ 'Reason', s.reason ], [ 'Intuition', s.intuition ], [ 'Presence', s.presence ]
	];
	return `<div class="chars">${ch.map(([ n, v ]) => `<div class="char"><div class="char-v">${sign(v)}</div><div class="char-l">${n}</div></div>`).join('')}</div>`;
};

// Forge Steel's sheet tracks up to 15 victories (hero-header-card.tsx)
const VICTORY_SLOTS = 15;
const diamond = (filled: boolean) =>
	`<svg class="dia${filled ? ' on' : ''}" viewBox="0 0 10 10"><path d="M5 0.6 9.4 5 5 9.4 0.6 5Z"/></svg>`;
const victories = (current: number) => `
	<div class="victories"><span class="box-l">Victories</span>${
		Array.from({ length: VICTORY_SLOTS }, (_x, n) => diamond(n < current)).join('')
	}</div>`;

const heroCard = (s: HeroSheet, hero: Hero): Card => {
	const identity = [
		`Level ${s.level ?? 1}`,
		s.ancestryName,
		s.className
	].filter(Boolean).join(' ');
	const sub = [ s.subclassName ? `${s.subclassName}${s.subclassTypeName ? ` (${s.subclassTypeName})` : ''}` : '', hero.career?.name ].filter(Boolean).join(' · ');
	const immun = s.immunities.map(i => `${i.damageType} ${i.value}`).concat((s.conditionImmunities ?? []).map(c => String(c)));
	const weak = s.weaknesses.map(w => `${w.damageType} ${w.value}`);
	const potencyRes = (s.potencyResistances ?? []).map(p => `${p.characteristic} +${p.value}`).join(', ');

	return {
		id: 'hero',
		size: 'large',
		title: s.name ?? 'Hero',
		accent: 'neutral',
		layout: 'hero',
		body: `
			<div class="hero-top">
				${hero.picture ? `<img class="portrait" src="${hero.picture}" alt="">` : ''}
				<div class="ident">
					<div class="ident-1">${esc(identity)}</div>
					<div class="ident-2">${esc(sub)}</div>
					${victories(s.currentVictories ?? 0)}
				</div>
				<div class="track">
					${writeIn('Wealth', String(s.wealth ?? ''), 'pencil')}
					${writeIn('Renown', String(s.renown ?? ''), 'pencil')}
					${writeIn('XP', String(s.xp ?? ''), 'pencil')}
				</div>
			</div>
			<div class="hero-mid">
				${characteristicsRow(s)}
				<div class="move">
					${writeIn('Size', esc(s.size))}
					${writeIn('Speed', esc(s.speed))}
					${writeIn('Disengage', String(s.disengage ?? ''))}
					${writeIn('Stability', String(s.stability ?? ''))}
				</div>
			</div>
			<div class="hero-bot">
				<div class="panel stamina">
					<h4>Stamina</h4>
					<div class="panel-row">
						${writeIn('Max', String(s.stamina.max ?? ''))}
						${writeIn('Current', '', 'blank wide')}
						${writeIn('Temp', '', 'blank')}
					</div>
					<div class="thresholds">Winded ≤ ${s.stamina.windedAt ?? ''} · Dying 0 to ${s.stamina.deadAt ?? ''}</div>
				</div>
				<div class="panel recov">
					<h4>Recoveries</h4>
					<div class="panel-row">
						${writeIn('Max', String(s.recoveries.max ?? ''))}
						${writeIn('Left', '', 'blank')}
					</div>
					<div class="thresholds">Each regains ${s.recoveries.value ?? ''} Stamina</div>
				</div>
				<div class="panel pot-panel">
					<h4>Potency</h4>
					<div class="panel-row">
						${writeIn('Weak', String(s.potencyWeak ?? ''))}
						${writeIn('Average', String(s.potencyAverage ?? ''))}
						${writeIn('Strong', String(s.potencyStrong ?? ''))}
					</div>
					<div class="thresholds">${potencyRes ? `Resist: ${esc(potencyRes)} · ` : ''}Save ends on ${s.saveTarget ?? 6}+${s.saveBonus ? ` (${sign(s.saveBonus)})` : ''}</div>
				</div>
			</div>
			<div class="hero-play">
				${writeIn(s.heroicResourceName ?? 'Resource', '', 'blank wide')}
				${writeIn('Surges', '', 'blank')}
				${writeIn('Hero Tokens', '', 'blank wide')}
				<div class="cond-track">
					<div class="box-l">Conditions (EoT / Save)</div>
					<div class="cond-list">${Object.values(ConditionType).filter(c => c !== ConditionType.Custom && c !== ConditionType.Quick).map(c => `<span>◇◇ ${esc(c)}</span>`).join('')}</div>
				</div>
			</div>
			<div class="hero-foot">
				<span><strong>Immunities:</strong> ${esc(immun.join(', ') || 'None')}</span>
				<span><strong>Weaknesses:</strong> ${esc(weak.join(', ') || 'None')}</span>
				<span><strong>Languages:</strong> ${esc((s.languages ?? []).join(', '))}</span>
			</div>`
	};
};

const combatCard = (s: HeroSheet): Card => {
	const mods: [string, number | undefined][] = [
		[ 'Speed', s.modifierSpeed ], [ 'Disengage', s.modifierDisengage ], [ 'Stability', s.modifierStability ],
		[ 'Stamina', s.modifierStamina ], [ 'Melee Dist.', s.modifierMeleeDistance ], [ 'Ranged Dist.', s.modifierRangedDistance ]
	];
	const dmg = (t1?: number, t2?: number, t3?: number) =>
		[ t1, t2, t3 ].some(v => v) ? `${sign(t1 ?? 0)} / ${sign(t2 ?? 0)} / ${sign(t3 ?? 0)}` : '—';
	const gains = (s.heroicResourceGains ?? []).map(g =>
		`<tr><td class="num">${esc(g.value)}</td><td>${esc(g.trigger)}${g.frequency && g.frequency !== 'At Will' ? ` <em>(${esc(g.frequency)})</em>` : ''}</td></tr>`).join('');
	const surgeGains = (s.surgeGains ?? []).map(g =>
		`<tr><td class="num">${esc(g.value)}</td><td>${esc(g.trigger)}${g.requirement ? ` <em>(${esc(g.requirement)})</em>` : ''}${g.condition ? ` — ${esc(g.condition)}` : ''}</td></tr>`).join('');
	const rollMods = (s.rollModifiers ?? []).map(f => featureHtml(f as never)).join('');

	return {
		id: 'combat',
		size: 'large',
		title: 'Combat & Resources',
		accent: 'neutral',
		layout: 'combat',
		body: `
			<div class="col">
				<h3>${esc(s.modifierTypes.join(' / ') || 'Kit')}: ${esc(s.modifierName ?? '—')}</h3>
				<div class="kit-gear"><span><strong>Weapon:</strong> ${esc(s.modifierWeaponImplement ?? '—')}</span><span><strong>Armor:</strong> ${esc(s.modifierArmorWard ?? '—')}</span></div>
				<div class="mods">${mods.map(([ n, v ]) => writeIn(n, sign(v ?? 0))).join('')}</div>
				<table class="dmg">
					<tr><th></th><th>≤11 / 12–16 / 17+</th></tr>
					<tr><td>Melee damage</td><td class="num">${dmg(s.modifierMeleeDamageT1, s.modifierMeleeDamageT2, s.modifierMeleeDamageT3)}</td></tr>
					<tr><td>Ranged damage</td><td class="num">${dmg(s.modifierRangedDamageT1, s.modifierRangedDamageT2, s.modifierRangedDamageT3)}</td></tr>
				</table>
				<h3>Surges</h3>
				<div class="surge-row">
					${writeIn('Surges', '', 'blank')}
					<div class="surge-rules">1 surge: +${esc((s.surgeDamageAmount ?? '').replace(/^\+/, ''))} damage to one target<br>2 surges: potency +1</div>
				</div>
				${surgeGains ? `<table class="gains"><tr><th>Gain</th><th>When</th></tr>${surgeGains}</table>` : ''}
				${rollMods ? `<h3>Roll Modifiers</h3>${rollMods}` : ''}
			</div>
			<div class="col">
				<div class="res-head"><h3>${esc(s.heroicResourceName ?? 'Heroic Resource')}</h3>${writeIn('Current', '', 'blank')}</div>
				${gains ? `<table class="gains"><tr><th>Gain</th><th>When</th></tr>${gains}</table>` : ''}
				<h3>Hero Tokens</h3>
				<div class="tokens">
					<p><strong>1:</strong> Gain 2 surges.</p>
					<p><strong>1:</strong> Succeed on a saving throw instead of failing.</p>
					<p><strong>1:</strong> Reroll a test and use the new result.</p>
					<p><strong>2:</strong> On your turn or when you take damage, regain Stamina equal to your recovery value without spending a Recovery.</p>
				</div>
			</div>`
	};
};

const flowCard = (id: string, title: string, blocks: string[]): Card | null => {
	const nonEmpty = blocks.filter(b => b && b.trim());
	return nonEmpty.length ? { id, size: 'large', title, accent: 'neutral', blocks: nonEmpty, layout: 'flow' } : null;
};

// Class features, with Forge Steel's "(continued in reference)" stubs swapped for the full text.
const classFeatureBlocks = (s: HeroSheet, hero: Hero): string[] => {
	const full = new Map(s.featuresReferenceOther.map(r => [ r.feature.id, r.feature ]));
	const shown = (s.classFeatures ?? [])
		// Each ability has its own small card, and the heroic resource is on the combat card
		.filter(f => f.type !== FeatureType.Ability && f.type !== FeatureType.HeroicResource)
		.map(f => full.get(f.id) ?? f);
	const used = new Set(shown.map(f => f.id));
	const extra = s.featuresReferenceOther.filter(r => !used.has(r.feature.id)).map(r => r.feature);
	return [ ...shown, ...extra ].map(f => featureHtml(f as never, hero));
};

const backgroundBlocks = (s: HeroSheet, hero: Hero): string[] => {
	const blocks: string[] = [];
	const c = s.culture;
	if (c) {
		const aspect = (label: string, f?: Feature) => f ? `<div class="f-line"><strong>${label}:</strong> ${f.name === label ? '' : esc(f.name)} ${featureHtml(f as never, hero).replace(/^<div class="feature">|<\/div>$/g, '')}</div>` : '';
		blocks.push(section(`Culture: ${c.name}`, `
			${aspect('Language', c.language)}
			${aspect('Environment', c.environment ?? undefined)}
			${aspect('Organization', c.organization ?? undefined)}
			${aspect('Upbringing', c.upbringing ?? undefined)}
			<div class="f-desc"><em>Edge on tests to recall lore about your culture, and to influence and interact with its people.</em></div>`));
	}
	if (s.career) {
		const ii = s.career.incitingIncident;
		blocks.push(section(`Career: ${s.career.name}`,
			s.career.benefits.map(f => featureHtml(f as never, hero)).join('') +
			(ii ? `<div class="feature"><div class="f-title">Inciting Incident: ${esc(ii.name)}</div><div class="f-desc">${md(ii.description)}</div></div>` : '')));
	}
	const comps = [ s.complication, ...s.extraComplications ].filter(Boolean);
	comps.forEach(cs => {
		blocks.push(section(`Complication: ${cs!.name}`, `
			${cs!.benefits.map(f => `<div class="feature"><div class="f-title">Benefit</div>${f.description ? md(f.description) : featureHtml(f as never, hero)}</div>`).join('')}
			${cs!.drawbacks.map(f => `<div class="feature"><div class="f-title">Drawback</div>${f.description ? md(f.description) : featureHtml(f as never, hero)}</div>`).join('')}`));
	});
	return blocks;
};

// Every skill, grouped by list, as on the Forge Steel sheet: known skills ◆, the rest ◇.
const skillsBlocks = (s: HeroSheet): string[] => {
	const have = new Set(s.skills ?? []);
	const mark = (k: string) => `<li class="${have.has(k) ? 'known' : ''}">${have.has(k) ? '◆' : '◇'} ${esc(k)}</li>`;
	const groups = [ ...(s.allSkills?.entries() ?? []) ].filter(([ , skills ]) => skills.length);
	const listed = new Set(groups.flatMap(([ , k ]) => k));
	const other = [ ...have ].filter(k => !listed.has(k));
	return [
		`<div class="note">Have 1+ skills that apply to a test? <strong>+2 bonus</strong>.</div>`,
		...groups.map(([ list, skills ]) => section(list, `<ul class="skill-list">${skills.map(mark).join('')}</ul>`)),
		other.length ? section('Other', `<ul class="skill-list">${other.map(mark).join('')}</ul>`) : '',
		section('Languages', `<div class="langs">${esc((s.languages ?? []).join(', '))}</div>`)
	];
};

const treasureCard = (i: ItemSheet, hero: Hero): Card => {
	const t = itemText(i);
	return {
		id: `item-${i.id}`,
		size: 'large',
		title: i.item.name,
		kicker: i.item.type,
		accent: 'neutral',
		layout: 'flow',
		blocks: [
			`<div class="item-meta"><span>${esc(i.item.keywords.join(', '))}</span><span>${esc(i.item.type)}</span></div>`,
			t.description ? `<div class="flavor">${md(t.description)}</div>` : '',
			md(t.effect),
			...t.features.map(f => f.description && !f.name ? `<div class="feature">${md(f.description)}</div>` : featureHtml(f as never, hero))
		].filter(Boolean)
	};
};

// Spare entries to write new projects into. The fit pass removes them from the end until
// the card fits, so they fill exactly the space the real projects leave.
const SPARE_PROJECTS = 15;

const projectsCard = (s: HeroSheet, hero: Hero): Card | null => {
	const have = (ok: boolean) => (ok ? '◆' : '◇');
	const entry = (p: HeroSheet['projects'][number]) => `
		<div class="proj">
			<div class="proj-1">
				<span class="p-name">${esc(p.name)}</span>
				<span class="p-roll">Roll: <strong>${esc(p.characteristic)}</strong></span>
				<span class="p-pts"><span class="cur">${p.pointsCurrent ?? 0}</span> / ${p.pointsGoal}</span>
			</div>
			<div class="proj-2">
				${p.prerequisites ? `<span>${have(p.havePrerequisites)} <em>Prerequisite:</em> ${esc(p.prerequisites)}</span>` : ''}
				${p.source ? `<span>${have(p.haveSource)} <em>Source:</em> ${esc(p.source)}</span>` : ''}
			</div>
		</div>`;
	const blank = `
		<div class="proj filler">
			<div class="proj-1">
				<span class="p-name"><span class="wl"></span></span>
				<span class="p-roll">Roll: <span class="wl s"></span></span>
				<span class="p-pts"><span class="wl s"></span> / <span class="wl s"></span></span>
			</div>
			<div class="proj-2">
				<span>◇ <em>Prerequisite:</em> <span class="wl"></span></span>
				<span>◇ <em>Source:</em> <span class="wl"></span></span>
			</div>
		</div>`;
	return {
		id: 'projects',
		size: 'large',
		title: 'Projects',
		accent: 'neutral',
		layout: 'projects',
		body: `
			<div class="proj-head"><span>Project points: <strong>${s.projectPoints ?? hero.state.projectPoints ?? 0}</strong></span><span>Points: progress / goal</span></div>
			${s.projects.map(entry).join('')}
			${blank.repeat(SPARE_PROJECTS)}`
	};
};

const yourTurnCard = (): Card => {
	const conditions = Object.values(ConditionType).filter(c => c !== ConditionType.Custom && c !== ConditionType.Quick);
	return {
		id: 'your-turn',
		size: 'large',
		title: 'Your Turn',
		accent: 'neutral',
		layout: 'turn',
		body: `
			<div class="col">
				<p>Each turn: a <strong>move action</strong>, a <strong>maneuver</strong> and a <strong>main action</strong>, in any order. You can trade your main action for a maneuver or move action.</p>
				<p>One <strong>triggered action</strong> per round when its trigger happens; free triggered actions are unlimited.</p>
				<div class="acts">
					<div><h4>Move Actions</h4><ul><li>Advance</li><li>Disengage</li><li>Ride</li></ul>
						<h4>Main Actions</h4><ul><li>Charge</li><li>Defend</li><li>Heal</li><li>Free Strike</li></ul></div>
					<div><h4>Maneuvers</h4><ul><li>Aid Attack</li><li>Catch Breath</li><li>Claw Dirt</li><li>Escape Grab</li><li>Grab</li><li>Hide</li><li>Knockback</li><li>Make or Assist Test</li><li>Search for Hidden Creature</li><li>Stand Up</li><li>Use Consumable</li></ul></div>
				</div>
			</div>
			<div class="col">
				<table class="conds"><tr><th>Condition</th><th>EoT</th><th>Save</th></tr>
					${conditions.map(c => `<tr><td>${esc(c)}</td><td class="num">◇</td><td class="num">◇</td></tr>`).join('')}
					<tr><td class="blank-cell"></td><td class="num">◇</td><td class="num">◇</td></tr>
				</table>
			</div>`
	};
};

// #endregion

export const planCards = (s: HeroSheet, hero: Hero, opts: PlanOptions): Card[] => {
	const large: (Card | null)[] = [
		heroCard(s, hero),
		combatCard(s),
		flowCard('class-features', `Class Features: ${s.className ?? ''}`, classFeatureBlocks(s, hero)),
		flowCard('ancestry', `Ancestry & Perks: ${s.ancestryName ?? ''}`, (s.ancestryTraitsPerksCombined ?? []).map(f => featureHtml(f as never, hero))),
		flowCard('background', 'Background', backgroundBlocks(s, hero)),
		{ ...flowCard('skills', 'Skills & Languages', skillsBlocks(s))!, layout: 'flow skills' }
	];

	const items = s.inventory ?? [];
	const isConsumable = (i: ItemSheet) => String(i.item.type).startsWith('Consumable');
	items.filter(i => !isConsumable(i)).forEach(i => large.push(treasureCard(i, hero)));
	large.push(projectsCard(s, hero));
	large.push(yourTurnCard());

	if (opts.extras) {
		[ RulesData.jumping, RulesData.falling, RulesData.difficultTerrain, RulesData.forcedMovement, RulesData.hiding, RulesData.concealment ]
			.forEach(r => large.push(flowCard(`rule-${r.label}`, r.label, [ md(r.content) ])));
	}

	const small: Card[] = [
		...s.abilities.map(abilityCard),
		...items.filter(isConsumable).map(consumableCard),
		...(s.titles ?? []).map(t => titleCard(t, hero))
	];
	if (opts.extras) {
		const have = new Set(s.abilities.map(a => a.name));
		small.push(...s.standardAbilities.filter(a => !have.has(a.name)).map(abilityCard));
	}

	return [ ...large.filter((c): c is Card => c !== null), ...small ];
};
