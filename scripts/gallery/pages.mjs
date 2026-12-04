import { FULL_ID } from './fixtures.mjs';

// Three widths on both sides of the 900px breakpoint where the form turns into two columns. Narrower phones and wider
// windows only add margin or squeeze the same layout, so they are left out.
export const viewports = [
  { name: 'mobile', label: 'Mobile', width: 390, height: 844 },
  { name: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { name: 'desktop', label: 'Desktop', width: 1280, height: 800 },
];

// `seeded: false` pages are shot before the recipes are added to the database. `click` names buttons (or, as
// `{ switch: 'name' }`, switches) to press, in order, before the shot: for what has no address of its own, like
// cooking mode.
export const pages = [
  { name: 'list-empty', label: 'Recipe list, empty', path: '/', seeded: false },
  { name: 'list', label: 'Recipe list', path: '/', seeded: true },
  { name: 'add', label: 'Add recipe', path: '/add', seeded: true },
  { name: 'from-photo', label: 'From a photo, opened directly', path: '/from-photo', seeded: true },
  { name: 'form-new', label: 'Recipe form, new', path: '/recipe/new', seeded: true },
  { name: 'form-edit', label: 'Recipe form, filled', path: `/recipe/edit/${FULL_ID}`, seeded: true },
  { name: 'form-step-ingredients', label: "Recipe form, a step's ingredients", path: `/recipe/edit/${FULL_ID}`, seeded: true, click: ['Change ingredients'] },
  { name: 'detail', label: 'Recipe detail', path: `/recipe/${FULL_ID}`, seeded: true },
  { name: 'detail-notes-sheet', label: 'Recipe detail, writing notes', path: `/recipe/${FULL_ID}`, seeded: true, click: ['Edit'] },
  { name: 'detail-simple', label: 'Recipe detail, minimal', path: '/recipe/gallery-simple', seeded: true },
  { name: 'detail-long', label: 'Recipe detail, long texts', path: '/recipe/gallery-long', seeded: true },
  { name: 'detail-cooking', label: 'Recipe detail, cooking mode', path: `/recipe/${FULL_ID}`, seeded: true, click: [{ switch: 'Cooking mode' }] },
  { name: 'settings', label: 'Settings', path: '/settings', seeded: true },
  { name: 'import-recipes', label: 'Import recipes', path: '/import-recipes', seeded: true },
  { name: 'sign-in', label: 'Sign in', path: '/sign-in', seeded: true },
  { name: 'catalog', label: 'Component catalog', path: '/dev/components', seeded: true },
];
