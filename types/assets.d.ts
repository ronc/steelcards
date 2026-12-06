// esbuild turns SVG imports into data URLs (scripts/build-derive.mjs)
declare module '*.svg' { const src: string; export default src; }
declare module '*.png' { const src: string; export default src; }
declare module '*.scss';
declare module '*.css';
