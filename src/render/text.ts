// Turns Forge Steel's text (markdown with some inline HTML) into card-ready HTML.
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: false });

export const esc = (s: string | number | undefined | null): string =>
	String(s ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

// Forge Steel writes potencies as `<span class="potency">r&lt;1]</span>` (and plain `R<WEAK]`
// in places). On a card they read better as a small badge: "R < 1".
const tidyPotency = (html: string) =>
	html
		// Ability tiers write potencies as inline code: `P < 0`
		.replace(/<code>\s*([MARIP])\s*&lt;\s*(-?\d+|WEAK|AVERAGE|STRONG)\s*<\/code>/gi,
			(_m, c: string, v: string) => `<span class="potency">${c.toUpperCase()}&thinsp;&lt;&thinsp;${v}</span>`)
		.replace(
		/<span class="potency">\s*([a-z])\s*&lt;\s*([^\]<]+)\]?\s*<\/span>/gi,
		(_m, c: string, v: string) => `<span class="potency">${c.toUpperCase()}&thinsp;&lt;&thinsp;${v.trim()}</span>`
	);

// Forge Steel's own "continued in reference" stub never applies: cards carry the full text.
const dropContinuation = (s: string) => s.replace(/<p class="continued-in-reference">[\s\S]*?<\/p>/g, '');

// Links (e.g. to steelcompendium.io) can't be followed on paper: keep the words only.
const unlink = (html: string) => html.replace(/<a [^>]*>([\s\S]*?)<\/a>/g, '$1');

export const md = (text: string | undefined | null): string => {
	if (!text || !text.trim()) return '';
	const html = marked.parse(dropContinuation(text.trim()), { async: false }) as string;
	return unlink(tidyPotency(html));
};

// Inline variant: no wrapping <p>, for short strings such as tier effects.
export const mdInline = (text: string | undefined | null): string => {
	if (!text || !text.trim()) return '';
	return unlink(tidyPotency(marked.parseInline(dropContinuation(text.trim()), { async: false }) as string));
};

export const sign = (n: number | undefined | null): string =>
	n === undefined || n === null ? '' : n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
