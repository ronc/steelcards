// Type stand-ins for the browser-only libraries that scripts/build-derive.mjs replaces
// with stubs when bundling Forge Steel for Node. Only the shapes Forge Steel touches.
declare module 'dompurify' {
	const DOMPurify: { sanitize: (s: string, o?: unknown) => string };
	export default DOMPurify;
}
declare module 'modern-screenshot' {
	export const domToImage: (el: HTMLElement, o?: unknown) => Promise<HTMLImageElement>;
}
declare module 'html2canvas' {
	const html2canvas: (el: HTMLElement, o?: unknown) => Promise<HTMLCanvasElement>;
	export default html2canvas;
}
declare module 'jspdf' {
	// Forge Steel constructs this under @ts-expect-error, so the constructor must reject its argument.
	export default class jspdf {
		constructor(o: never);
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		[key: string]: any;
	}
}
declare module 'uuid' {
	export const v4: () => string;
}
interface ImportMeta {
	hot?: { accept: (cb?: () => void) => void };
}
