import { FULL_ID } from './fixtures.mjs';

export const viewports = [
  { name: 'mobile-small', label: 'Mobile small', width: 320, height: 568 },
  { name: 'mobile', label: 'Mobile', width: 390, height: 844 },
  { name: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { name: 'desktop', label: 'Desktop', width: 1280, height: 800 },
  { name: 'widescreen', label: 'Widescreen', width: 1920, height: 1080 },
];

// `seeded: false` pages are shot before the recipes are added to the database.
export const pages = [
  { name: 'list-empty', label: 'Recipe list, empty', path: '/', seeded: false },
  { name: 'list', label: 'Recipe list', path: '/', seeded: true },
  { name: 'add', label: 'Add recipe', path: '/add', seeded: true },
  { name: 'form-new', label: 'Recipe form, new', path: '/recipe/new', seeded: true },
  { name: 'form-edit', label: 'Recipe form, filled', path: `/recipe/edit/${FULL_ID}`, seeded: true },
  { name: 'detail', label: 'Recipe detail', path: `/recipe/${FULL_ID}`, seeded: true },
  { name: 'detail-simple', label: 'Recipe detail, minimal', path: '/recipe/gallery-simple', seeded: true },
  { name: 'detail-long', label: 'Recipe detail, long texts', path: '/recipe/gallery-long', seeded: true },
  { name: 'settings', label: 'Settings', path: '/settings', seeded: true },
  { name: 'catalog', label: 'Component catalog', path: '/dev/components', seeded: true },
];
