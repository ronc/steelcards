# steelcards

Turns a Forge Steel hero export (`.ds-hero`) into a PDF of cards for a binder. Originally written for an A5 binder but will work with any pocket sheets that hold 6×4" and 2.5×3.5" cards.

Many thanks to Andy Aiken for his original project at  https://github.com/andyaiken/forgesteel

Go checkout his site at https://forgesteel.net

- **Large cards, 6×4" landscape**: hero stats and trackers, combat & resources, class features, ancestry & perks, background, skills & languages, leveled treasures, projects, and a "Your Turn" reference.
- **Small cards, 2.5×3.5" portrait**: one per ability (colour-coded by action type, with tier damage already worked out), consumable and title.

Cards are laid out on **US Letter** sheets with crop marks: 4 large or 9 small cards per sheet.

## Usage

Requires Node 24+ and Google Chrome (or a Playwright Chromium).

```sh
git clone --recurse-submodules git@github.com:ronc/steelcards.git
cd steelcards
npm install
npm run cards -- path/to/hero.ds-hero              # writes out/hero.pdf
npm run cards -- hero.ds-hero -o cards.pdf --extras
```

Options:

| Option | Effect |
|---|---|
| `-o file.pdf` | Output path (default `out/<hero>.pdf`) |
| `--extras` | Add standard maneuvers (small cards) and common rules such as jumping and falling (large cards) |
| `--only large` / `--only small` | Print one card size only |
| `--html file.html` | Also save the laid-out HTML, to check in a browser |

`npm run derive -- hero.ds-hero` prints the computed hero sheet as JSON.

**Printing:** print at **100% / "Actual size"**, not "Fit to page", then cut along the crop marks. Each card has a thin white margin inside its cut line, so a slightly-off cut won't clip the border.

## How it works

The hero file stores choices, not results: Stamina, recoveries, potency, kit bonuses and tier damage are all calculated. steelcards doesn't reimplement the Draw Steel rules. It runs Forge Steel's own rules code (`HeroUpdateLogic`, `HeroSheetBuilder`, `ClassicSheetBuilder`), pinned as a git submodule in `vendor/forgesteel`. `scripts/build-derive.mjs` bundles that code for Node with esbuild, stubbing out the browser-only parts.

The rest:

- `src/cards/plan.ts` decides which cards a hero gets and what goes on each.
- `src/render/` lays the cards out in headless Chrome. Text shrinks to fit (from 9pt / 8pt down to 6pt). A small card that still doesn't fit becomes a large card, and a large card that doesn't fit continues onto a "2/2" card.

## Development

```sh
npm test            # derived values vs. the Forge Steel sheet, card plan, print layout
npm run typecheck
```

To update the rules data, move the submodule to a newer Forge Steel commit and run the tests:

```sh
git -C vendor/forgesteel pull origin main && npm test
```

## Licence

GPL-3.0. steelcards bundles code from [Forge Steel](https://github.com/andyaiken/forgesteel) (GPL-3.0) by Andy Aiken. Draw Steel is a trademark of MCDM Productions, LLC; this project isn't affiliated with or endorsed by MCDM.
