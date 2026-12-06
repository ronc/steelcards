import "./node-shims";
// Runs the Forge Steel rules code over a hero export and returns the computed sheet.
// Everything numeric on the cards (stamina, recoveries, tier damage, potency...)
// comes from here, not from our own reimplementation of the rules.
import { ClassicSheetBuilder } from '@/logic/classic-sheet/classic-sheet-builder';
import { FactoryLogic } from '@/logic/factory-logic';
import { Hero } from '@/models/hero';
import { HeroSheet } from '@/models/classic-sheets/hero-sheet';
import { HeroSheetBuilder } from '@/logic/hero-sheet/hero-sheet-builder';
import { HeroUpdateLogic } from '@/logic/update/hero-update-logic';
import { Options } from '@/models/options';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookData } from '@/data/sourcebook-data';
import { SourcebookLogic } from '@/logic/sourcebook-logic';

export { ClassicSheetBuilder };

export interface Derived {
	hero: Hero;
	sheet: HeroSheet;
	sourcebooks: Sourcebook[];
	options: Options;
}

export const deriveHero = async (heroJson: string): Promise<Derived> => {
	const hero = JSON.parse(heroJson) as Hero;
	const builtIn = await SourcebookData.loadAll();
	const sourcebooks = SourcebookLogic.getSourcebooks(builtIn, []);
	HeroUpdateLogic.updateHero(hero, sourcebooks);

	const options = FactoryLogic.createOptions();
	const sheet = HeroSheetBuilder.buildHeroSheet(hero, sourcebooks, options);
	return { hero, sheet, sourcebooks, options };
};
