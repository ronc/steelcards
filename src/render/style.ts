// Print stylesheet. Physical units only (in / pt). Text inside a card is sized in em
// relative to .fit, so the fit-to-card pass can shrink a whole card by changing one value.
export const BASE_PT = { large: 9, small: 8 };
export const MIN_PT = 6;
// A large card that can be split continues onto a second card rather than drop below this
export const SPLIT_BELOW_PT = 7;

export const CSS = `
@page { size: 8.5in 11in; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'PT Sans', sans-serif; color: #1d1d1d; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

.sheet { position: relative; width: 8.5in; height: 11in; overflow: hidden; page-break-after: always; break-after: page; }
.sheet:last-child { page-break-after: auto; break-after: auto; }
.marks { position: absolute; left: 0; top: 0; z-index: 2; }
.marks line { stroke: #000; stroke-width: 0.006; }
.slot { position: absolute; }
.face { position: absolute; left: 0; top: 0; }

/* Each card keeps a white margin inside its cut line, so a slightly-off cut never clips the frame. */
.card {
	--accent: #444; --accent-soft: #f1f1f1;
	position: absolute; inset: 4.5pt;
	border: 1.1pt solid var(--accent); border-radius: 6pt;
	display: flex; flex-direction: column; overflow: hidden;
	padding: 4pt 6pt 2.5pt;
}
.accent-main { --accent: #b3122d; --accent-soft: #fbecee; }
.accent-maneuver { --accent: #1b74b3; --accent-soft: #e9f2fa; }
.accent-triggered { --accent: #18804a; --accent-soft: #e8f5ee; }
.accent-free-strike { --accent: #6a6a6a; --accent-soft: #f0f0f0; }
.accent-move { --accent: #8a5a00; --accent-soft: #f8f1e4; }
.accent-neutral { --accent: #3a3a3a; --accent-soft: #f0f0f0; }

.card-h { border-bottom: 0.8pt solid var(--accent); padding-bottom: 2pt; margin-bottom: 3pt; flex: none; }
.kicker { font-family: 'Roboto Slab', serif; font-size: 6pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
.title-row { display: flex; align-items: center; gap: 4pt; }
.card-h h2 { font-family: 'Roboto Slab', serif; font-weight: 600; margin: 0; flex: 1; line-height: 1.1; }
.large .card-h h2 { font-size: 11pt; }
.small .card-h h2 { font-size: 9pt; }
.part { font-size: 6pt; color: #777; }
.cost { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; width: 17pt; height: 17pt; border: 0.9pt solid var(--accent); border-radius: 50%; line-height: 1; }
.cost b { font-size: 8pt; }
.cost i { font-size: 3.6pt; font-style: normal; text-transform: uppercase; }

.fit { flex: 1; min-height: 0; overflow: hidden; line-height: 1.22; }
.large .fit { font-size: ${BASE_PT.large}pt; }
.small .fit { font-size: ${BASE_PT.small}pt; }
.fit-inner { height: 100%; }
.card-f { flex: none; font-size: 4.5pt; color: #999; text-align: right; letter-spacing: 0.04em; padding-top: 1pt; }

p { margin: 0 0 0.35em; }
ul, ol { margin: 0 0 0.35em; padding-left: 1.2em; }
li { margin: 0 0 0.1em; }
h2, h3, h4, .kicker, .f-title, .char-v, .box-v, .ident-1, .cost b { font-variation-settings: 'wght' var(--wght, 500); }
.kicker { --wght: 400; }
.char-v, .box-v, .cost b { --wght: 600; }
h3 { font-family: 'Roboto Slab', serif; font-size: 1.05em; font-weight: 600; margin: 0.35em 0 0.2em; color: var(--accent); }
h3:first-child { margin-top: 0; }
h4 { font-family: 'Roboto Slab', serif; font-size: 0.92em; font-weight: 600; margin: 0.4em 0 0.15em; }
table { border-collapse: collapse; width: 100%; margin: 0.15em 0 0.4em; break-inside: avoid-column; }
th { text-align: left; font-weight: 700; font-size: 0.9em; border-bottom: 0.5pt solid #999; padding: 0.1em 0.3em; }
td { vertical-align: top; padding: 0.15em 0.3em; border-bottom: 0.4pt solid #ddd; }
td.num, th.num { text-align: center; white-space: nowrap; }
em { color: #333; }
strong { font-weight: 700; }

.potency { display: inline-block; background: #1d1d1d; color: #fff; font-weight: 700; font-size: 0.85em; padding: 0 0.3em; border-radius: 0.2em; line-height: 1.25; }
.chips { display: inline; }
.chip { display: inline-block; border: 0.5pt solid #bbb; background: #f4f4f4; border-radius: 0.25em; padding: 0 0.3em; margin: 0 0.2em 0.1em 0; font-size: 0.92em; }
.chip.unselected { color: #999; font-style: italic; }

/* Features */
.feature { margin: 0 0 0.45em; break-inside: avoid-column; }
.f-title { font-family: 'Roboto Slab', serif; font-weight: 600; font-size: 1em; margin-bottom: 0.1em; }
.f-line { margin: 0 0 0.15em; }
.f-desc { margin: 0.05em 0 0.15em; }
.f-desc table, .feature table { font-size: 0.92em; }
.blk { break-inside: avoid-column; margin-bottom: 0.5em; }
.note { font-style: italic; margin-bottom: 0.4em; }
.flavor { font-style: italic; color: #444; margin-bottom: 0.35em; }

/* Flowing large cards: two columns, filled left then right. Overflow shows up as a third column. */
.layout-flow .fit-inner { column-count: 2; column-gap: 12pt; column-fill: auto; column-rule: 0.4pt solid #ddd; }

/* Write-in boxes */
.box { border: 0.8pt solid #555; border-radius: 3pt; text-align: center; padding: 1pt 2pt 0.5pt; min-width: 24pt; }
.box-v { font-family: 'Roboto Slab', serif; font-size: 1.45em; font-weight: 600; min-height: 1.3em; line-height: 1.2; }
.box-l { font-size: 0.68em; text-transform: uppercase; letter-spacing: 0.05em; color: #555; }
.box.blank .box-v { min-height: 1.3em; }
.box.wide { min-width: 48pt; }
/* Values printed light so the current value can be written over them */
.box.pencil .box-v { color: #b5b5b5; }
.victories { display: flex; align-items: center; gap: 1.6pt; margin-top: 2pt; }
.victories .box-l { margin-right: 3pt; }
.dia { width: 8.5pt; height: 8.5pt; }
.dia path { fill: #fff; stroke: #333; stroke-width: 0.9; }
.dia.on path { fill: #c8c8c8; }

/* Hero card */
.layout-hero .fit-inner { display: flex; flex-direction: column; gap: 4pt; }
.hero-top { display: flex; align-items: center; gap: 7pt; }
.portrait { width: 0.62in; height: 0.62in; border-radius: 50%; object-fit: cover; border: 0.8pt solid #555; }
.ident { flex: 1; }
.ident-1 { font-family: 'Roboto Slab', serif; font-size: 1.3em; font-weight: 600; }
.ident-2 { color: #444; }
.track { display: flex; gap: 3pt; }
.track .box { min-width: 30pt; }
.hero-mid { display: flex; gap: 8pt; align-items: stretch; }
.chars { display: flex; gap: 3pt; }
.char { border: 1pt solid #333; border-radius: 4pt; text-align: center; width: 36pt; padding: 1.5pt 0; }
.char-v { font-family: 'Roboto Slab', serif; font-size: 2.1em; font-weight: 600; line-height: 1.1; }
.char-l { font-size: 0.68em; text-transform: uppercase; letter-spacing: 0.05em; }
.move { display: flex; gap: 3pt; flex: 1; justify-content: flex-end; align-items: center; }
.hero-bot { display: flex; gap: 5pt; }
.panel { border: 0.8pt solid #bbb; border-radius: 4pt; padding: 2pt 4pt; flex: 1; }
.panel h4 { margin: 0 0 2pt; font-size: 0.95em; color: var(--accent); text-transform: uppercase; letter-spacing: 0.05em; }
.panel-row { display: flex; gap: 3pt; }
.panel-row .box { flex: 1; min-width: 0; }
.stamina { flex: 1.5; }
.pot-panel { flex: 1.2; }
.thresholds { font-size: 0.86em; margin-top: 2pt; color: #333; }
.hero-play { display: flex; gap: 4pt; align-items: stretch; }
.cond-track { flex: 1; border: 0.8pt solid #bbb; border-radius: 4pt; padding: 1.5pt 4pt; }
.cond-list { display: flex; flex-wrap: wrap; gap: 0.5pt 7pt; font-size: 0.9em; margin-top: 1pt; }
.hero-foot { display: flex; flex-wrap: wrap; gap: 2pt 10pt; font-size: 0.92em; }

/* Combat card */
.layout-combat .fit-inner, .layout-turn .fit-inner { display: flex; gap: 12pt; }
.layout-combat .col, .layout-turn .col { flex: 1; min-width: 0; }
.kit-gear { display: flex; flex-direction: column; margin-bottom: 3pt; }
.mods { display: flex; gap: 2pt; margin-bottom: 3pt; }
.mods .box { flex: 1; min-width: 0; padding: 0.5pt 1pt; }
.mods .box-v { font-size: 1.15em; }
.mods .box-l { font-size: 0.6em; }
.dmg td:first-child { white-space: nowrap; }
.surge-row { display: flex; gap: 6pt; align-items: center; margin-bottom: 3pt; }
.res-head { display: flex; align-items: center; justify-content: space-between; gap: 6pt; margin-bottom: 2pt; }
.res-head h3 { margin: 0; }
.gains td.num { font-family: 'Roboto Slab', serif; font-weight: 600; width: 1.8em; }
.tokens p { margin: 0 0 0.25em; }

/* Your Turn card */
.acts { display: flex; gap: 10pt; }
.acts ul { list-style: none; padding-left: 0; }
.acts h4 { white-space: nowrap; }
.acts li::before { content: '— '; color: #999; }
.conds td, .conds th { padding: 0.12em 0.4em; }

/* Skills: every skill, three columns */
.layout-skills .fit-inner { column-count: 3; }
.skill-list { list-style: none; padding: 0; margin: 0 0 0.2em; }
.skill-list li { margin: 0; color: #555; }
.skill-list li.known { color: #000; font-weight: 700; }
.layout-skills .blk { break-inside: auto; }
.layout-skills h3 { break-after: avoid-column; }

/* Projects: one full-width entry per project, then blank entries */
.proj-head { display: flex; justify-content: space-between; font-size: 0.9em; color: #444; border-bottom: 0.6pt solid #888; padding-bottom: 0.15em; }
.proj { border-bottom: 0.5pt solid #bbb; padding: 0.3em 0 0.25em; }
.proj-1 { display: flex; align-items: baseline; gap: 1em; }
.p-name { flex: 1; font-weight: 700; display: flex; }
.p-roll { white-space: nowrap; }
.p-pts { white-space: nowrap; min-width: 6.5em; text-align: right; }
.p-pts .cur { font-family: 'Roboto Slab', serif; font-weight: 600; }
.proj-2 { display: flex; gap: 1.5em; font-size: 0.9em; color: #333; margin-top: 0.1em; }
.proj-2 > span { flex: 1; display: flex; align-items: baseline; gap: 0.3em; white-space: nowrap; }
.proj-2 > span:not(:has(.wl)) { white-space: normal; display: inline; }
/* Write-in line */
.wl { display: inline-block; flex: 1; min-width: 3em; border-bottom: 0.5pt solid #999; height: 0.9em; }
.wl.s { flex: none; width: 2.5em; min-width: 0; }
.blank-cell { min-width: 6em; }

/* Ability and item cards */
.a-meta { border-bottom: 0.5pt solid #ccc; padding-bottom: 0.2em; margin-bottom: 0.3em; }
.a-meta .row { display: flex; justify-content: space-between; gap: 0.5em; }
.a-meta .act { color: var(--accent); font-weight: 700; white-space: nowrap; }
.a-meta .uses { letter-spacing: 0.15em; font-size: 1.1em; }
.ico { height: 0.95em; width: auto; vertical-align: -0.12em; margin-right: 0.2em; }
.a-sec { margin-bottom: 0.25em; }
.a-sec p { margin-bottom: 0.25em; }
.a-sec h4 { margin: 0.2em 0 0.05em; font-size: 1em; }
.qual { font-style: italic; }
.roll { margin: 0.15em 0 0.35em; }
.roll-h { font-weight: 700; margin-bottom: 0.1em; }
.tier { display: flex; align-items: flex-start; gap: 0.35em; margin-bottom: 0.12em; }
.tier-i { height: 1.05em; width: auto; flex: none; margin-top: 0.05em; }
.item-meta { display: flex; justify-content: space-between; font-size: 0.92em; color: #444; border-bottom: 0.5pt solid #ccc; margin-bottom: 0.3em; break-inside: avoid-column; }
.title-feature { margin-top: 0.3em; }

/* A small card moved up to a large card keeps its single-column look, in two columns */
.promoted .fit-inner { column-count: 2; column-gap: 12pt; column-fill: auto; column-rule: 0.4pt solid #ddd; }
`;
