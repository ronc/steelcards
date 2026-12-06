// HTML for one Forge Steel feature. A plain-string port of Forge Steel's classic-sheet
// FeatureComponent (src/components/panels/classic-sheet/components/feature-component.tsx),
// so a feature reads the same on a card as it does on their sheet.
import { FeatureLogic } from '@/logic/feature-logic';
import { FeatureType } from '@/enums/feature-type';
import { Format } from '@/utils/format';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { ModifierLogic } from '@/logic/modifier-logic';
import { PerkList } from '@/enums/perk-list';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { SkillList } from '@/enums/skill-list';
import { esc, md, sign } from './text';

// Feature data varies by type; the switch below narrows it by hand.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFeature = { id: string, name: string, description: string, type: FeatureType, data: any };

const chips = (names: string[]) =>
	names.length
		? `<span class="chips">${names.map(n => `<span class="chip">${esc(n)}</span>`).join('')}</span>`
		: '<span class="chips"><span class="chip unselected">Unselected</span></span>';

const line = (label: string, rest = '') => `<div class="f-line"><strong>• ${label}</strong>${rest}</div>`;

// Forge Steel's pluralize appends "s" even to a plural name ("2 Languagess").
const plural = (name: string, n: number) => (/s$/i.test(name) ? name : SheetFormatter.pluralize(name, n));

const nameOf = (s: unknown) => (typeof s === 'string' ? s : (s as { name: string }).name);

const allSkillLists = (lists: SkillList[]) =>
	Object.values(SkillList).filter(l => l !== SkillList.Custom).every(l => lists.includes(l));
const allPerkLists = (lists: PerkList[]) => Object.values(PerkList).every(l => lists.includes(l));

export const featureHtml = (feature: AnyFeature, hero?: Hero): string => {
	const f = feature;
	const d = f.data;
	switch (f.type) {
		case FeatureType.Text:
		case FeatureType.Multiple:
		case FeatureType.Package:
			if (!f.description?.trim()) return '';
			return `<div class="feature"><div class="f-title">${esc(f.name)}</div><div class="f-desc">${md(f.description)}</div></div>`;

		case FeatureType.LanguageChoice:
		case FeatureType.Choice:
		case FeatureType.ItemChoice: {
			const count = d.count === 'ancestry' && hero ? HeroLogic.getAncestryPoints(hero) : d.count;
			return `<div class="feature">${line(`${d.count} ${esc(plural(f.name, count))}`, ' ' + chips(d.selected.map(nameOf)))}</div>`;
		}

		case FeatureType.AncestryChoice:
			return `<div class="feature">${line(`${esc(f.name)}: `, esc(d.selected?.name))}</div>`;

		case FeatureType.SkillChoice:
		case FeatureType.Perk: {
			const isSkill = f.type === FeatureType.SkillChoice;
			const lists: string[] | undefined = isSkill
				? (allSkillLists(d.listOptions) ? undefined : d.listOptions)
				: (allPerkLists(d.lists) ? undefined : d.lists);
			const label = `${d.count} ${SheetFormatter.joinCommasOr(lists)} ${SheetFormatter.pluralize(isSkill ? 'Skill' : 'Perk', d.count)}`
				.replace(/\s+/g, ' ');
			return `<div class="feature">${line(esc(label), ' ' + chips(d.selected.map(nameOf)))}</div>`;
		}

		case FeatureType.Bonus: {
			const value = hero ? ModifierLogic.calculateModifierValue(d, hero) : d.value;
			return `<div class="feature">${line(`${esc(f.name)}: `, `${sign(value)} ${esc(d.field)}`)}</div>`;
		}

		case FeatureType.CharacteristicBonus:
			return `<div class="feature">${line('Characteristic Bonus: ', `${sign(d.value)} ${esc(d.characteristic)}`)}</div>`;

		case FeatureType.Ability:
			// Every ability gets its own small card; here it is only named.
			return `<div class="feature">${line(`${esc(f.name)}`, ' <em>(ability card)</em>')}</div>`;

		case FeatureType.ClassAbility: {
			const cost = Format.capitalize(String(d.cost)) + (typeof d.cost === 'number' ? ' Cost' : '');
			return `<div class="feature">${line(`${esc(cost)} Class ${d.count > 1 ? 'Abilities' : 'Ability'}:`, ' ' + chips(d.selectedIDs))}</div>`;
		}

		case FeatureType.AbilityDistance:
		case FeatureType.AbilityDamage: {
			const value = hero ? ModifierLogic.calculateModifierValue(d, hero) : d.value;
			const kind = f.type === FeatureType.AbilityDistance ? 'distance' : 'damage';
			return `<div class="feature">${line(`[${esc([ ...d.keywords ].sort(SheetFormatter.sortKeywords).join(' '))}] Abilities: `, `${sign(value)} ${kind}`)}</div>`;
		}

		case FeatureType.DamageModifier: {
			const parts = (d.modifiers as { type: string, damageType: string, value: number }[])
				.map(m => `${esc(m.type)}: ${esc(m.damageType)} ${hero ? ModifierLogic.calculateModifierValue(m as never, hero) : m.value}`);
			return `<div class="feature"><div class="f-title">${esc(f.name)}</div><div class="f-desc">${parts.join('; ')}</div></div>`;
		}

		case FeatureType.Domain:
		case FeatureType.DomainFeature:
			return `<div class="feature">${line(`${esc(plural(f.name, d.count))}:`, ' ' + chips(d.selected.map(nameOf)))}</div>`;

		case FeatureType.ConditionImmunity:
			return `<div class="feature">${line(`${esc(f.name)}: `, `Immune to ${esc(d.conditions.join(', '))}`)}</div>`;

		case FeatureType.HeroicResource:
			return `<div class="feature">${line('Heroic Resource: ', esc(f.name))}${d.details ? `<div class="f-desc">${md(d.details)}</div>` : ''}</div>`;

		case FeatureType.HeroicResourceThreshold: {
			const req = FeatureLogic.getThresholdRequirement(d) + (d.level > 1 ? ` (level ${d.level}+)` : '');
			const text = SheetFormatter.getThresholdBenefitText(d.feature).map(t => `<div class="f-desc">${md(t)}</div>`).join('');
			return `<div class="feature">${line(`${esc(req)}: `, esc(d.feature.name))}${text}</div>`;
		}

		case FeatureType.SurgeGain:
			return `<div class="feature"><div class="f-title">${esc(f.name)}</div><div class="f-desc">${esc(SheetFormatter.getSurgeGainSummary(d))}${d.condition ? ' ' + esc(d.condition) : ''}</div>${f.description ? `<div class="f-desc">${md(f.description)}</div>` : ''}</div>`;

		case FeatureType.PotencyResistance:
			return `<div class="feature">${line(`${esc(f.name)}: `, esc(SheetFormatter.getPotencyResistanceSummary(d)))}</div>`;

		case FeatureType.RollModifier: {
			const what = [ ...(d.characteristics ?? []), ...(d.skills ?? []), ...(d.skillLists ?? []).map((l: string) => `${l} skills`) ];
			const target = `${what.length ? what.join(' / ') + ' ' : ''}${String(d.rollType).toLowerCase()}s`;
			return `<div class="feature">${line(`${esc(f.name)}: `, `${esc(d.modifier)} on ${esc(target)}${d.condition ? ` <em>${esc(d.condition.charAt(0).toLowerCase() + d.condition.slice(1))}</em>` : ''}`)}</div>`;
		}

		case FeatureType.Kit:
			return `<div class="feature">${line('Kit: ', esc(f.description ? f.name : 'You can use a Kit'))}${f.description ? `<div class="f-desc">${md(f.description)}</div>` : ''}</div>`;

		case FeatureType.Follower:
			return `<div class="feature">${line('Follower: ', esc(d.follower.name) + (d.follower.type ? ` <em>(${esc(d.follower.type)})</em>` : ''))}</div>`;

		case FeatureType.Companion:
			return `<div class="feature">${line(`${esc(f.type)}: `, esc(d.selected?.name))}</div>`;

		case FeatureType.PackageContent:
			return '';

		default:
			return `<div class="feature">${line(`${esc(f.type)}: `, esc(f.name))}${f.description ? `<div class="f-desc">${md(f.description)}</div>` : ''}</div>`;
	}
};
