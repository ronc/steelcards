// Lays out the cards in headless Chromium, shrinks text to fit each card, moves
// content that still doesn't fit onto bigger or extra cards, then prints the PDF.
import { Browser, chromium } from 'playwright';
import { BASE_PT, MIN_PT, SPLIT_BELOW_PT } from './style';
import { documentHtml, impose } from './layout';
import { Card } from '../cards/plan';

export interface FitResult {
	id: string;
	fontPt: number;
	overflow: boolean;
}

export interface RenderResult {
	html: string;
	pdf: Buffer;
	cards: Card[];
	fits: FitResult[];
	// Cards that still overflow at the minimum font size (text is cut off on these)
	overflowing: string[];
}

// Runs inside the page. For each card, steps the font size down until the content fits.
const fitScript = ({ base, min }: { base: { large: number, small: number }, min: number }) => {
	const overflows = (fit: HTMLElement, inner: HTMLElement) =>
		inner.scrollHeight > fit.clientHeight + 0.5 || inner.scrollWidth > inner.clientWidth + 0.5;
	return [ ...document.querySelectorAll<HTMLElement>('.card') ].map(card => {
		const fit = card.querySelector<HTMLElement>('.fit')!;
		const inner = card.querySelector<HTMLElement>('.fit-inner')!;
		let pt = card.classList.contains('large') ? base.large : base.small;
		fit.style.fontSize = `${pt}pt`;
		// Spare write-in space goes first: drop filler from the end before shrinking any text
		const fillers = [ ...card.querySelectorAll<HTMLElement>('.filler') ];
		while (overflows(fit, inner) && fillers.length) fillers.pop()!.remove();
		while (overflows(fit, inner) && pt > min) {
			pt = Math.max(min, Math.round((pt - 0.25) * 100) / 100);
			fit.style.fontSize = `${pt}pt`;
		}
		return { id: card.dataset.id!, fontPt: pt, overflow: overflows(fit, inner) };
	});
};

const launch = async (): Promise<Browser> => {
	try {
		return await chromium.launch();
	} catch {
		// No Playwright-managed browser installed: fall back to the system Chrome.
		return await chromium.launch({ channel: 'chrome' });
	}
};

// Splits a flowing card's blocks into two cards. Returns null if it can't be split further.
const split = (card: Card): Card[] | null => {
	if (!card.blocks || card.blocks.length < 2) return null;
	const mid = Math.ceil(card.blocks.length / 2);
	return [
		{ ...card, id: `${card.id}~a`, blocks: card.blocks.slice(0, mid) },
		{ ...card, id: `${card.id}~b`, blocks: card.blocks.slice(mid) }
	];
};

const promote = (card: Card): Card => ({ ...card, size: 'large', promoted: true });

// Labels continuation cards "1/2", "2/2" and orders them after their first part.
const labelParts = (cards: Card[]): Card[] => {
	const root = (id: string) => id.replace(/~.*$/, '');
	const groups = new Map<string, Card[]>();
	cards.forEach(c => groups.set(root(c.id), [ ...(groups.get(root(c.id)) ?? []), c ]));
	return cards.map(c => {
		const g = groups.get(root(c.id))!;
		return g.length > 1 ? { ...c, part: `${g.indexOf(c) + 1}/${g.length}` } : { ...c, part: undefined };
	});
};

export const renderPdf = async (planned: Card[], heroName: string, fonts: string): Promise<RenderResult> => {
	const browser = await launch();
	try {
		const page = await browser.newPage();
		let cards = planned;
		let fits: FitResult[] = [];
		let html = '';

		for (let pass = 0; pass < 12; pass++) {
			html = documentHtml(impose(labelParts(cards)), heroName, fonts);
			await page.setContent(html, { waitUntil: 'load' });
			await page.evaluate(() => document.fonts.ready);
			fits = await page.evaluate(fitScript, { base: BASE_PT, min: MIN_PT });

			const byId = new Map(cards.map(c => [ c.id, c ]));
			const over = new Set(fits.filter(f => {
				if (f.overflow) return true;
				// Too small to read comfortably, and the content can be split: continue it instead
				const c = byId.get(f.id);
				return c?.size === 'large' && (c.blocks?.length ?? 0) > 1 && f.fontPt < SPLIT_BELOW_PT;
			}).map(f => f.id));
			if (!over.size) break;

			let changed = false;
			cards = cards.flatMap(c => {
				if (!over.has(c.id)) return [ c ];
				if (c.size === 'small') { changed = true; return [ promote(c) ]; }
				const parts = split(c);
				if (parts) { changed = true; return parts; }
				return [ c ];
			});
			if (!changed) break;
		}

		cards = labelParts(cards);
		const pdf = await page.pdf({
			width: '8.5in',
			height: '11in',
			printBackground: true,
			margin: { top: '0', right: '0', bottom: '0', left: '0' },
			preferCSSPageSize: true
		});
		return {
			html: await page.content(),
			pdf,
			cards,
			fits,
			overflowing: fits.filter(f => f.overflow).map(f => f.id)
		};
	} finally {
		await browser.close();
	}
};
