// Library entry point (used by the tests): the same code paths the CLI runs.
export { deriveHero } from './forge/derive';
export { planCards } from './cards/plan';
export { renderPdf } from './render/pdf';
export { fontsCss, impose, CARD, PAGE } from './render/layout';
export { BASE_PT, MIN_PT, SPLIT_BELOW_PT } from './render/style';
