// The screen atlas's map (a `FlowChart`): where each screen leads, drawn by hand in the chart's own units. A node's key
// is its screen's key in screens.ts, so pressing a box opens that screen; a test checks every screen has one. Keep it
// in step with the app: a new screen needs a box here and the arrow that leads to it.
import type { FlowBand, FlowEdge, FlowNode } from '@/components/ui';

export const flowSize = { width: 1000, height: 1126 };

const w = 150;
const h = 46;
const small = 36;

type Place = { x: number; y: number; height?: number; dashed?: boolean };

const places: Record<string, Place> = {
  overview: { x: 24, y: 250 },
  add: { x: 220, y: 90 },
  fromPhoto: { x: 420, y: 36 },
  newRecipe: { x: 620, y: 90 },
  // Opened by the browser extension, in a tab behind the page being read
  extensionSave: { x: 820, y: 36, dashed: true },
  recipe: { x: 420, y: 250 },
  editRecipe: { x: 620, y: 250 },
  cookbooks: { x: 220, y: 380 },
  cookbook: { x: 420, y: 380 },
  justCook: { x: 420, y: 490 },
  cookRecipe: { x: 620, y: 490 },
  groceries: { x: 220, y: 490 },
  settings: { x: 220, y: 640 },
  signIn: { x: 420, y: 576, height: small },
  sharing: { x: 420, y: 620, height: small },
  importRecipes: { x: 420, y: 664, height: small },
  tags: { x: 420, y: 708, height: small },
  tidyTags: { x: 620, y: 708, height: small },
  sentRecipes: { x: 420, y: 752, height: small },
  grocerySuggestions: { x: 420, y: 796, height: small },
  components: { x: 420, y: 840, height: small },
  credits: { x: 420, y: 884, height: small },
  foodPreferences: { x: 420, y: 928, height: small },
  invite: { x: 220, y: 1016, dashed: true },
  join: { x: 420, y: 1016 },
  sent: { x: 620, y: 1016, dashed: true },
};

/** The boxes, with a line under each title from `sub` (its key → text), e.g. how many states it has. */
export function flowNodes(titles: Record<string, string>, subs: Record<string, string>): FlowNode[] {
  return Object.entries(places).map(([key, place]) => ({
    key,
    title: titles[key] ?? key,
    sub: subs[key],
    x: place.x,
    y: place.y,
    width: w,
    height: place.height ?? h,
    dashed: place.dashed,
  }));
}

export const flowKeys = Object.keys(places);

/** The arrows' labels are the names of the actions that lead on, so they are given in the active language. */
export function flowEdges(labels: Record<'add' | 'photo' | 'writeLink' | 'read' | 'save' | 'open' | 'edit' | 'book' | 'recipe' | 'justCook' | 'groceries' | 'settings' | 'join' | 'afterJoining' | 'saveThenOpen', string>): FlowEdge[] {
  const children = ['signIn', 'sharing', 'importRecipes', 'tags', 'sentRecipes', 'grocerySuggestions', 'components', 'credits', 'foodPreferences'];
  return [
    { points: [[99, 250], [99, 113], [220, 113]], label: labels.add, labelAt: [150, 106] },
    { points: [[174, 273], [420, 273]], label: labels.open, labelAt: [300, 266] },
    { points: [[99, 296], [99, 403], [220, 403]], label: labels.book, labelAt: [150, 396] },
    { points: [[99, 465], [495, 465], [495, 490]], label: labels.justCook, labelAt: [300, 460] },
    { points: [[570, 513], [620, 513]], label: labels.open, labelAt: [595, 506] },
    { points: [[99, 403], [99, 513], [220, 513]], label: labels.groceries, labelAt: [160, 506], arrow: true },
    { points: [[99, 513], [99, 663], [220, 663]], label: labels.settings, labelAt: [160, 656] },
    { points: [[370, 113], [620, 113]], label: labels.writeLink, labelAt: [490, 106] },
    { points: [[370, 100], [400, 100], [400, 59], [420, 59]], label: labels.photo, labelAt: [372, 80] },
    { points: [[570, 59], [695, 59], [695, 90]], label: labels.read, labelAt: [640, 52] },
    { points: [[680, 136], [680, 190], [495, 190], [495, 250]], label: labels.save, labelAt: [590, 184] },
    { points: [[570, 273], [620, 273]], label: labels.edit, labelAt: [595, 266] },
    { points: [[370, 403], [420, 403]] },
    { points: [[495, 380], [495, 296]], label: labels.recipe, labelAt: [458, 346] },
    { points: [[370, 663], [400, 663]], arrow: false },
    { points: [[400, 594], [400, 946]], arrow: false },
    ...children.map((key): FlowEdge => ({ points: [[400, places[key].y + 18], [420, places[key].y + 18]] })),
    { points: [[570, 726], [620, 726]] },
    { points: [[370, 1039], [420, 1039]], label: labels.join, labelAt: [395, 1032] },
    { points: [[495, 1062], [495, 1082], [10, 1082], [10, 273], [24, 273]], label: labels.afterJoining, labelAt: [140, 1076] },
    { points: [[695, 1016], [695, 320], [540, 320], [540, 296]], label: labels.saveThenOpen, labelAt: [790, 560] },
  ];
}

/** The stripes; `top` and `bottom` in the chart's units. */
export function flowBands(labels: Record<'adding' | 'reading' | 'cookbooks' | 'groceries' | 'account' | 'links', string>): FlowBand[] {
  return [
    { top: 20, bottom: 200, label: labels.adding },
    { top: 210, bottom: 330, label: labels.reading, shaded: false },
    { top: 340, bottom: 460, label: labels.cookbooks },
    { top: 470, bottom: 550, label: labels.groceries, shaded: false },
    { top: 560, bottom: 976, label: labels.account },
    { top: 986, bottom: 1106, label: labels.links },
  ];
}
