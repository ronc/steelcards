// Places cards on US Letter sheets with crop marks, and produces the HTML document.
import fs from 'node:fs';
import path from 'node:path';
import { Card } from '../cards/plan';
import { esc } from './text';
import { CSS } from './style';

export const PAGE = { w: 8.5, h: 11 };
// Card sizes as they are read: large cards are landscape, small cards portrait.
export const CARD = {
	large: { w: 5.25, h: 4 },
	small: { w: 2.5, h: 3.5 }
};
// Cards per sheet. Large cards are turned a quarter turn so four fit on a portrait
// Letter page (2 x 2, 8 x 10.5"); small cards sit upright, 3 x 3 (7.5 x 10.5").
// Every page stays portrait, so the whole PDF prints with one setting.
const GRID = {
	large: { cols: 2, rows: 2, rotated: true },
	small: { cols: 3, rows: 3, rotated: false }
};

// The space a card takes on the sheet (swapped for rotated cards)
const slotSize = (size: 'large' | 'small') =>
	GRID[size].rotated ? { w: CARD[size].h, h: CARD[size].w } : CARD[size];

// Crop marks sit outside the card block: a small gap, then a short hairline.
const MARK_GAP = 0.06;
const MARK_LEN = 0.16;
// Every point where cut lines meet (between cards too) also gets a small cross, so each
// card keeps a horizontal and a vertical mark at all four corners whatever order you cut
// in. The arms run along the cut lines, 4.5pt from each card's frame, so they never touch it.
const CROSS_ARM = 0.1;

export interface Sheet {
	size: 'large' | 'small';
	cards: Card[];
}

export const impose = (cards: Card[]): Sheet[] => {
	const sheets: Sheet[] = [];
	(['large', 'small'] as const).forEach(size => {
		const ofSize = cards.filter(c => c.size === size);
		const per = GRID[size].cols * GRID[size].rows;
		for (let i = 0; i < ofSize.length; i += per) {
			sheets.push({ size, cards: ofSize.slice(i, i + per) });
		}
	});
	return sheets;
};

const cropMarks = (size: 'large' | 'small', x0: number, y0: number) => {
	const { w, h } = slotSize(size);
	const { cols, rows } = GRID[size];
	const x1 = x0 + cols * w;
	const y1 = y0 + rows * h;
	const lines: string[] = [];
	const ln = (xa: number, ya: number, xb: number, yb: number) =>
		lines.push(`<line x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb}"/>`);
	for (let c = 0; c <= cols; c++) {
		const x = x0 + c * w;
		ln(x, y0 - MARK_GAP, x, y0 - MARK_GAP - MARK_LEN);
		ln(x, y1 + MARK_GAP, x, y1 + MARK_GAP + MARK_LEN);
	}
	for (let r = 0; r <= rows; r++) {
		const y = y0 + r * h;
		ln(x0 - MARK_GAP, y, x0 - MARK_GAP - MARK_LEN, y);
		ln(x1 + MARK_GAP, y, x1 + MARK_GAP + MARK_LEN, y);
	}
	for (let c = 0; c <= cols; c++) {
		for (let r = 0; r <= rows; r++) {
			const x = x0 + c * w;
			const y = y0 + r * h;
			ln(x - CROSS_ARM, y, x + CROSS_ARM, y);
			ln(x, y - CROSS_ARM, x, y + CROSS_ARM);
		}
	}
	return `<svg class="marks" viewBox="0 0 ${PAGE.w} ${PAGE.h}" width="${PAGE.w}in" height="${PAGE.h}in">${lines.join('')}</svg>`;
};

const cardHtml = (card: Card, heroName: string) => {
	const body = card.blocks ? card.blocks.join('\n') : (card.body ?? '');
	const classes = [ 'card', card.size, `accent-${card.accent}`, ...(card.layout ?? '').split(' ').filter(Boolean).map(l => `layout-${l}`), card.promoted ? 'promoted' : '' ].filter(Boolean).join(' ');
	return `
	<div class="${classes}" data-id="${esc(card.id)}">
		<header class="card-h">
			${card.kicker ? `<div class="kicker">${esc(card.kicker)}</div>` : ''}
			<div class="title-row">
				<h2>${esc(card.title)}</h2>
				${card.part ? `<span class="part">${esc(card.part)}</span>` : ''}
				${card.cost ? `<span class="cost"><b>${card.cost}</b><i>cost</i></span>` : ''}
			</div>
		</header>
		<div class="fit"><div class="fit-inner">${body}</div></div>
		<footer class="card-f">${esc(heroName)}</footer>
	</div>`;
};

const sheetHtml = (sheet: Sheet, heroName: string) => {
	const { w, h } = slotSize(sheet.size);
	const { cols, rows, rotated } = GRID[sheet.size];
	const card = CARD[sheet.size];
	const x0 = (PAGE.w - cols * w) / 2;
	const y0 = (PAGE.h - rows * h) / 2;
	// A rotated card is laid out at its reading size, then turned clockwise into its slot.
	// Layout sizes (and so the fit-to-card pass) are unaffected by the transform.
	const turn = rotated ? `transform:translate(${w}in,0) rotate(90deg);transform-origin:0 0;` : '';
	const cards = sheet.cards.map((c, i) => {
		const x = x0 + (i % cols) * w;
		const y = y0 + Math.floor(i / cols) * h;
		return `<div class="slot" style="left:${x}in;top:${y}in;width:${w}in;height:${h}in">` +
			`<div class="face" style="width:${card.w}in;height:${card.h}in;${turn}">${cardHtml(c, heroName)}</div></div>`;
	}).join('');
	return `<section class="sheet">${cropMarks(sheet.size, x0, y0)}${cards}</section>`;
};

const fontFace = (family: string, file: string, weight: string, style: string) => {
	const data = fs.readFileSync(file).toString('base64');
	return `@font-face { font-family: '${family}'; src: url(data:font/ttf;base64,${data}) format('truetype'); font-weight: ${weight}; font-style: ${style}; }`;
};

export const fontsCss = (forgeRoot: string) => {
	const f = (p: string) => path.join(forgeRoot, 'src/assets/fonts', p);
	return [
		fontFace('PT Sans', f('pt/regular.ttf'), '400', 'normal'),
		fontFace('PT Sans', f('pt/bold.ttf'), '700', 'normal'),
		fontFace('PT Sans', f('pt/italic.ttf'), '400', 'italic'),
		fontFace('PT Sans', f('pt/bold-italic.ttf'), '700', 'italic'),
		fontFace('Roboto Slab', f('roboto-slab/RobotoSlab-Variable.ttf'), '100 900', 'normal')
	].join('\n');
};

export const documentHtml = (sheets: Sheet[], heroName: string, fonts: string) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${esc(heroName)} — steelcards</title>
<style>${fonts}</style>
<style>${CSS}</style>
</head><body>
${sheets.map(s => sheetHtml(s, heroName)).join('\n')}
</body></html>`;
