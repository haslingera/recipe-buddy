// What the screen atlas (/dev/screens) can open: every screen of the app, each in the states that change its layout.
// Keep it up to date in the same pull request as the change (CLAUDE.md, UI kit rule 7): a new screen, and any new state
// that changes a screen's layout (an empty state, an error, a sheet), goes in here. `npm test` checks that every route
// in src/app has a screen here, but it can't see a missing state.
import type { Knob, KnobValues } from '@/lib/knobs';

/**
 * Where a state opens. `{recipe:full}` and `{cookbook:weeknight}` stand for a made-up recipe or cookbook of the frame's
 * profile (src/lib/atlas/fixtures.ts); with Lena's or Max's recipes, for the first one there.
 */
export type AtlasState = {
  key: string;
  /** Translation key under `atlas.state`. */
  label: string;
  path: string;
  /**
   * The screen's knobs as this state sets them (see `knobs` on the screen); the rest are real. A component's knob is
   * written with its owner, `recipeForm.sheet`.
   */
  knobs?: Record<string, string>;
  /** Opens at the end of the page (a band under a long recipe), or at its start (a page that opens at its end, scrolled up). */
  scroll?: 'end' | 'start';
  /** Shown with this much made-up data, whatever is chosen (a long grocery list, a short one, an empty one). */
  data?: 'many' | 'few' | 'none';
  /** Opens the form with an imported draft: from a link (`filled`: with parts RecipeBuddy filled in), a pasted text, a PDF, or read from this many photos. */
  draft?: 'link' | 'filled' | 'text' | 'pdf' | number;
  /** Photos waiting on the photo import page. */
  photos?: number;
  /** PDFs waiting on the photo import page, after the photos. */
  pdfs?: number;
  /** Shown with some recipes even when "None" is chosen, as it is about one of them. */
  needsRecipes?: boolean;
  /** Only means something signed in. */
  needsAccount?: boolean;
  /** Only works where test login is on (pull request previews). */
  needsTestLogin?: boolean;
};

/**
 * A screen, the states that change its layout, and its knobs: what it can be switched to on the page itself (the dev
 * overlay, src/lib/knobs.ts), every state and variant it has. A state is a named set of knobs (`knobs` on the state).
 */
export type AtlasScreen = { key: string; route: string; states: AtlasState[]; knobs?: Knob[] };
export type AtlasGroup = { key: string; screens: AtlasScreen[] };

export const atlasGroups: AtlasGroup[] = [
  {
    key: 'start',
    screens: [
      {
        key: 'overview',
        route: 'index',
        knobs: [
          { key: 'search', options: ['typing', 'noMatch'] },
          { key: 'selecting', options: ['several'] },
          { key: 'links', options: ['waiting'] },
          { key: 'filter', options: ['open', 'chosen', 'typing', 'nothing', 'zero', 'filtered', 'noFit'] },
          { key: 'tag', options: ['held'] },
          { key: 'tabs', options: ['half', 'away'] },
          { key: 'timer', options: ['several'] },
        ],
        states: [
          { key: 'list', label: 'list', path: '/' },
          { key: 'timerChips', label: 'timerChips', path: '/', knobs: { timer: 'several' }, data: 'many', needsRecipes: true },
          { key: 'tabsHalf', label: 'tabsHalf', path: '/', knobs: { tabs: 'half' }, data: 'many', needsRecipes: true },
          { key: 'tabsAway', label: 'tabsAway', path: '/', knobs: { tabs: 'away' }, data: 'many', needsRecipes: true },
          { key: 'queued', label: 'queuedLinks', path: '/', knobs: { links: 'waiting' } },
          { key: 'unchecked', label: 'unchecked', path: '/', knobs: { 'recipeRow.unchecked': 'show' }, needsRecipes: true },
          { key: 'long', label: 'longRows', path: '/', knobs: { 'recipeRow.title': 'long', 'recipeRow.time': 'long', 'recipeRow.source': 'show', 'recipeRow.rating': 'show' }, needsRecipes: true },
          { key: 'search', label: 'search', path: '/', knobs: { search: 'typing' }, needsRecipes: true },
          { key: 'noMatch', label: 'noMatch', path: '/', knobs: { search: 'noMatch' }, needsRecipes: true },
          { key: 'filters', label: 'filters', path: '/', knobs: { filter: 'open' }, needsRecipes: true },
          { key: 'filtersChosen', label: 'filtersChosen', path: '/', knobs: { filter: 'chosen' }, needsRecipes: true },
          { key: 'filtersTyping', label: 'filtersTyping', path: '/', knobs: { filter: 'typing' }, needsRecipes: true },
          { key: 'filtersNothing', label: 'filtersNothing', path: '/', knobs: { filter: 'nothing' }, needsRecipes: true },
          { key: 'filtersZero', label: 'filtersZero', path: '/', knobs: { filter: 'zero' }, needsRecipes: true },
          { key: 'filtered', label: 'filtered', path: '/', knobs: { filter: 'filtered' }, needsRecipes: true },
          { key: 'noFit', label: 'noFit', path: '/', knobs: { filter: 'noFit' }, needsRecipes: true },
          { key: 'selecting', label: 'selecting', path: '/', knobs: { selecting: 'several' }, needsRecipes: true },
          { key: 'tagSheet', label: 'heldTag', path: '/', knobs: { tag: 'held' }, needsRecipes: true },
        ],
      },
    ],
  },
  {
    key: 'adding',
    screens: [
      {
        key: 'add',
        route: 'add',
        knobs: [
          { key: 'link', options: ['busy', 'noRecipe', 'blocked', 'offline', 'copied', 'text', 'textBusy', 'textNoRecipe', 'textTooLong', 'textUnavailable'] },
          { key: 'openPage', options: ['login', 'found', 'reading', 'noRecipe', 'long', 'blocked'] },
          { key: 'sheet', options: ['copiedPicture'] },
          { key: 'extension', options: ['offered'] },
        ],
        states: [
          { key: 'start', label: 'start', path: '/add' },
          { key: 'linkBusy', label: 'linkBusy', path: '/add', knobs: { link: 'busy' } },
          { key: 'linkNoRecipe', label: 'linkNoRecipe', path: '/add', knobs: { link: 'noRecipe' } },
          { key: 'linkBlocked', label: 'linkBlocked', path: '/add', knobs: { link: 'blocked' } },
          { key: 'openPage', label: 'openPage', path: '/add', knobs: { openPage: 'login' } },
          { key: 'openPageFound', label: 'openPageFound', path: '/add', knobs: { openPage: 'found' } },
          { key: 'openPageReading', label: 'openPageReading', path: '/add', knobs: { openPage: 'reading' } },
          { key: 'openPageNoRecipe', label: 'openPageNoRecipe', path: '/add', knobs: { openPage: 'noRecipe' } },
          { key: 'openPageLong', label: 'openPageLong', path: '/add', knobs: { openPage: 'long' } },
          { key: 'openPageBlocked', label: 'openPageBlocked', path: '/add', knobs: { openPage: 'blocked' } },
          { key: 'linkOffline', label: 'linkOffline', path: '/add', knobs: { link: 'offline' } },
          { key: 'copiedLink', label: 'copiedLink', path: '/add', knobs: { link: 'copied' } },
          { key: 'text', label: 'text', path: '/add', knobs: { link: 'text' } },
          { key: 'textReading', label: 'textReading', path: '/add', knobs: { link: 'textBusy' } },
          { key: 'textNoRecipe', label: 'textNoRecipe', path: '/add', knobs: { link: 'textNoRecipe' } },
          { key: 'textTooLong', label: 'textTooLong', path: '/add', knobs: { link: 'textTooLong' } },
          { key: 'textUnavailable', label: 'textUnavailable', path: '/add', knobs: { link: 'textUnavailable' } },
          { key: 'pasteSheet', label: 'pasteSheet', path: '/add', knobs: { sheet: 'copiedPicture' } },
          { key: 'extensionHint', label: 'extensionHint', path: '/add', knobs: { extension: 'offered' } },
          { key: 'extensionHintNoRecipe', label: 'extensionHintNoRecipe', path: '/add', knobs: { extension: 'offered', link: 'noRecipe' } },
          { key: 'extensionHintBlocked', label: 'extensionHintBlocked', path: '/add', knobs: { extension: 'offered', link: 'blocked' } },
        ],
      },
      // The tab the browser extension saves in, behind the page being read
      { key: 'extensionSave', route: 'extension-save', knobs: [{ key: 'page', options: ['saving'] }], states: [{ key: 'saving', label: 'extensionSaving', path: '/extension-save', knobs: { page: 'saving' } }] },
      {
        key: 'fromPhoto',
        route: 'from-photo',
        knobs: [{ key: 'reading', options: ['busy', 'noRecipe'] }, { key: 'pasted', options: ['full', 'pdfTooBig'] }, { key: 'viewer', options: ['viewing'] }],
        states: [
          { key: 'empty', label: 'noPhotos', path: '/from-photo' },
          { key: 'onePhoto', label: 'onePhoto', path: '/from-photo', photos: 1 },
          { key: 'full', label: 'fourPhotos', path: '/from-photo', photos: 4 },
          { key: 'pasteFull', label: 'pasteFull', path: '/from-photo', photos: 4, knobs: { pasted: 'full' } },
          { key: 'reading', label: 'reading', path: '/from-photo', photos: 2, knobs: { reading: 'busy' } },
          { key: 'noRecipe', label: 'photoNoRecipe', path: '/from-photo', photos: 2, knobs: { reading: 'noRecipe' } },
          { key: 'photo', label: 'photoOpen', path: '/from-photo', photos: 4, knobs: { viewer: 'viewing' } },
          { key: 'pdf', label: 'pdfPage', path: '/from-photo', photos: 1, pdfs: 1 },
          { key: 'pdfTooBig', label: 'pdfTooBig', path: '/from-photo', photos: 1, knobs: { pasted: 'pdfTooBig' } },
        ],
      },
      {
        key: 'newRecipe',
        route: 'recipe/new',
        states: [
          { key: 'blank', label: 'blank', path: '/recipe/new' },
          { key: 'fromLink', label: 'fromLink', path: '/recipe/new?from=import', draft: 'link' },
          { key: 'fromLinkFilled', label: 'fromLinkFilled', path: '/recipe/new?from=import', draft: 'filled' },
          { key: 'fromPhotos', label: 'fromPhotos', path: '/recipe/new?from=photo', draft: 2 },
          { key: 'fromText', label: 'fromText', path: '/recipe/new?from=import', draft: 'text' },
          { key: 'fromPdf', label: 'fromPdf', path: '/recipe/new?from=photo', draft: 'pdf' },
          { key: 'pasteSheet', label: 'coverPasteSheet', path: '/recipe/new', knobs: { 'recipeForm.sheet': 'copiedPicture' } },
        ],
      },
    ],
  },
  {
    key: 'recipe',
    screens: [
      {
        key: 'recipe',
        route: 'recipe/[id]',
        knobs: [
          { key: 'photo', options: ['none', 'photo'], group: 'content' },
          { key: 'title', options: ['long'], group: 'content' },
          { key: 'description', options: ['none', 'long'], group: 'content' },
          { key: 'rating', options: ['none', 'rated'], group: 'content' },
          { key: 'notes', options: ['none', 'long', 'writing'], group: 'content' },
          { key: 'ingredients', options: ['none', 'many'], group: 'content' },
          { key: 'steps', options: ['none', 'many'], group: 'content' },
          { key: 'nutrition', options: ['none', 'working', 'page', 'estimate', 'perIngredient'], group: 'loading' },
          { key: 'diet', options: ['none', 'chosen'], group: 'content' },
          { key: 'translation', options: ['translating', 'translated'], group: 'loading' },
          { key: 'cooking', options: ['off', 'on', 'ticked'], group: 'cooking' },
          { key: 'timer', options: ['running', 'up', 'chip', 'several'], group: 'cooking' },
          // Of the full recipe's coconut milk (butter beans where it can't do without)
          { key: 'swap', options: ['picking', 'loading', 'answer', 'chosen', 'long', 'noneOfThese', 'needed', 'again', 'offline', 'limit', 'failed', 'swapped', 'swappedOut'], group: 'cooking' },
          { key: 'sheet', options: ['send', 'delete', 'cookbooks', 'cookbooksNoMatch', 'cookbooksNone', 'cookbooksSeveral', 'groceries', 'alarms'], group: 'overlays' },
          { key: 'tag', options: ['held'], group: 'overlays' },
          { key: 'menu', options: ['open'], group: 'overlays' },
          { key: 'viewer', options: ['viewing', 'zoomed'], group: 'overlays' },
          { key: 'scroll', options: ['scrolled'], group: 'overlays' },
          { key: 'tabs', options: ['half', 'away'], group: 'overlays' },
          { key: 'page', options: ['gone'], group: 'overlays' },
        ],
        states: [
          { key: 'full', label: 'recipeFull', path: '/recipe/{recipe:full}', needsRecipes: true },
          { key: 'bare', label: 'recipeBare', path: '/recipe/{recipe:bare}', needsRecipes: true },
          { key: 'long', label: 'recipeLong', path: '/recipe/{recipe:long}', needsRecipes: true },
          { key: 'pot', label: 'recipePot', path: '/recipe/{recipe:plain}', needsRecipes: true },
          { key: 'scrolled', label: 'scrolledName', path: '/recipe/{recipe:full}', knobs: { scroll: 'scrolled' }, needsRecipes: true },
          { key: 'tagSheet', label: 'heldTag', path: '/recipe/{recipe:full}', knobs: { tag: 'held' }, needsRecipes: true },
          { key: 'cooking', label: 'cooking', path: '/recipe/{recipe:long}', knobs: { cooking: 'on' }, needsRecipes: true },
          { key: 'cookingTicked', label: 'cookingTicked', path: '/recipe/{recipe:long}', knobs: { cooking: 'ticked' }, needsRecipes: true },
          { key: 'timer', label: 'timer', path: '/recipe/{recipe:long}', knobs: { timer: 'running' }, needsRecipes: true },
          { key: 'timerUp', label: 'timerUp', path: '/recipe/{recipe:long}', knobs: { timer: 'up' }, needsRecipes: true },
          { key: 'timerChip', label: 'timerChip', path: '/recipe/{recipe:long}', knobs: { timer: 'chip' }, needsRecipes: true },
          { key: 'timerChips', label: 'timerChips', path: '/recipe/{recipe:long}', knobs: { timer: 'several' }, needsRecipes: true },
          { key: 'swapPicking', label: 'swapPicking', path: '/recipe/{recipe:full}', knobs: { swap: 'picking' }, needsRecipes: true },
          { key: 'swapLoading', label: 'swapLoading', path: '/recipe/{recipe:full}', knobs: { swap: 'loading' }, needsRecipes: true },
          { key: 'swapSheet', label: 'swapSheet', path: '/recipe/{recipe:full}', knobs: { swap: 'answer' }, needsRecipes: true },
          { key: 'swapChosen', label: 'swapChosen', path: '/recipe/{recipe:full}', knobs: { swap: 'chosen' }, needsRecipes: true },
          { key: 'swapLong', label: 'swapLong', path: '/recipe/{recipe:full}', knobs: { swap: 'long' }, needsRecipes: true },
          { key: 'swapNone', label: 'swapNone', path: '/recipe/{recipe:full}', knobs: { swap: 'noneOfThese' }, needsRecipes: true },
          { key: 'swapNeeded', label: 'swapNeeded', path: '/recipe/{recipe:full}', knobs: { swap: 'needed' }, needsRecipes: true },
          { key: 'swapAgain', label: 'swapAgain', path: '/recipe/{recipe:full}', knobs: { swap: 'again' }, needsRecipes: true },
          { key: 'swapOffline', label: 'swapOffline', path: '/recipe/{recipe:full}', knobs: { swap: 'offline' }, needsRecipes: true },
          { key: 'swapLimit', label: 'swapLimit', path: '/recipe/{recipe:full}', knobs: { swap: 'limit' }, needsRecipes: true },
          { key: 'swapFailed', label: 'swapFailed', path: '/recipe/{recipe:full}', knobs: { swap: 'failed' }, needsRecipes: true },
          { key: 'swapped', label: 'swapped', path: '/recipe/{recipe:full}', knobs: { swap: 'swapped' }, needsRecipes: true },
          { key: 'swappedOut', label: 'swappedOut', path: '/recipe/{recipe:full}', knobs: { swap: 'swappedOut' }, needsRecipes: true },
          { key: 'swappedCooking', label: 'swappedCooking', path: '/recipe/{recipe:full}', knobs: { swap: 'swapped', cooking: 'on' }, needsRecipes: true },
          // As while the page scrolls down
          { key: 'tabsHalf', label: 'tabsHalf', path: '/recipe/{recipe:full}', knobs: { scroll: 'scrolled', tabs: 'half' }, needsRecipes: true },
          { key: 'tabsAway', label: 'tabsAway', path: '/recipe/{recipe:full}', knobs: { scroll: 'scrolled', tabs: 'away' }, needsRecipes: true },
          // The page's end, where the tabs stay away
          { key: 'tabsEnd', label: 'tabsEnd', path: '/recipe/{recipe:full}', scroll: 'end', knobs: { tabs: 'away' }, needsRecipes: true },
          { key: 'chipsTabsAway', label: 'chipsTabsAway', path: '/recipe/{recipe:long}', knobs: { timer: 'several', tabs: 'away' }, needsRecipes: true },
          { key: 'dietHint', label: 'dietHint', path: '/recipe/{recipe:full}', knobs: { diet: 'chosen' }, needsRecipes: true },
          { key: 'dietHintsMany', label: 'dietHintsMany', path: '/recipe/{recipe:long}', knobs: { diet: 'chosen' }, needsRecipes: true },
          { key: 'nutritionFromPage', label: 'nutritionFromPage', path: '/recipe/{recipe:shakshuka}', needsRecipes: true },
          { key: 'nutritionPerIngredient', label: 'nutritionPerIngredient', path: '/recipe/{recipe:full}', knobs: { nutrition: 'perIngredient' }, needsRecipes: true },
          { key: 'nutritionWorking', label: 'nutritionWorking', path: '/recipe/{recipe:full}', knobs: { nutrition: 'working' }, needsRecipes: true },
          { key: 'translating', label: 'translating', path: '/recipe/{recipe:full}', knobs: { translation: 'translating' }, needsRecipes: true },
          { key: 'translated', label: 'translated', path: '/recipe/{recipe:full}', knobs: { translation: 'translated' }, needsRecipes: true },
          { key: 'alarms', label: 'alarmSheet', path: '/recipe/{recipe:long}', knobs: { sheet: 'alarms' }, needsRecipes: true },
          { key: 'notes', label: 'notesSheet', path: '/recipe/{recipe:full}', knobs: { notes: 'writing' }, needsRecipes: true },
          { key: 'cookbooks', label: 'cookbooksSheet', path: '/recipe/{recipe:full}', knobs: { sheet: 'cookbooks' }, needsRecipes: true },
          { key: 'cookbooksNoMatch', label: 'cookbooksNoMatch', path: '/recipe/{recipe:full}', knobs: { sheet: 'cookbooksNoMatch' }, needsRecipes: true },
          { key: 'cookbooksNone', label: 'cookbooksNone', path: '/recipe/{recipe:full}', knobs: { sheet: 'cookbooksNone' }, needsRecipes: true },
          { key: 'cookbooksSeveral', label: 'cookbooksSeveral', path: '/recipe/{recipe:full}', knobs: { sheet: 'cookbooksSeveral' }, needsRecipes: true },
          { key: 'send', label: 'sendSheet', path: '/recipe/{recipe:full}', knobs: { sheet: 'send' }, needsRecipes: true, needsAccount: true },
          { key: 'menu', label: 'recipeMenu', path: '/recipe/{recipe:full}', knobs: { menu: 'open' }, needsRecipes: true },
          { key: 'delete', label: 'deleteSheet', path: '/recipe/{recipe:full}', knobs: { sheet: 'delete' }, needsRecipes: true },
          { key: 'groceries', label: 'grocerySheet', path: '/recipe/{recipe:full}', knobs: { sheet: 'groceries' }, needsRecipes: true },
          { key: 'photo', label: 'photoOpen', path: '/recipe/{recipe:full}', knobs: { viewer: 'viewing' }, needsRecipes: true },
          { key: 'photoZoomed', label: 'photoZoomed', path: '/recipe/{recipe:full}', knobs: { viewer: 'zoomed' }, needsRecipes: true },
          { key: 'gone', label: 'recipeGone', path: '/recipe/gone' },
        ],
      },
      {
        key: 'editRecipe',
        route: 'recipe/edit/[id]',
        states: [
          { key: 'full', label: 'recipeFull', path: '/recipe/edit/{recipe:full}', needsRecipes: true },
          { key: 'long', label: 'recipeLong', path: '/recipe/edit/{recipe:long}', needsRecipes: true },
          { key: 'scrolled', label: 'scrolledName', path: '/recipe/edit/{recipe:long}', knobs: { 'recipeForm.scroll': 'scrolled' }, needsRecipes: true },
          { key: 'unsaved', label: 'unsavedSheet', path: '/recipe/edit/{recipe:full}', knobs: { 'recipeForm.sheet': 'unsaved' }, needsRecipes: true },
          { key: 'coverReplaced', label: 'coverReplaced', path: '/recipe/edit/{recipe:full}', knobs: { 'recipeForm.cover': 'replaced' }, needsRecipes: true },
          { key: 'photo', label: 'photoOpen', path: '/recipe/edit/{recipe:full}', knobs: { 'recipeForm.viewer': 'viewing' }, needsRecipes: true },
        ],
      },
    ],
  },
  {
    key: 'cookbooks',
    screens: [
      {
        key: 'cookbooks',
        route: 'cookbooks',
        knobs: [
          { key: 'search', options: ['typing', 'noMatch'] },
          { key: 'selecting', options: ['several', 'deleting'] },
        ],
        states: [
          { key: 'list', label: 'list', path: '/cookbooks' },
          { key: 'selecting', label: 'selecting', path: '/cookbooks', knobs: { selecting: 'several' } },
          { key: 'search', label: 'search', path: '/cookbooks', knobs: { search: 'typing' } },
          { key: 'noMatch', label: 'noMatch', path: '/cookbooks', knobs: { search: 'noMatch' } },
          { key: 'deleteSeveral', label: 'deleteCookbooks', path: '/cookbooks', knobs: { selecting: 'deleting' } },
        ],
      },
      {
        key: 'cookbook',
        route: 'cookbook/[id]',
        knobs: [
          { key: 'selecting', options: ['several'] },
          { key: 'sheet', options: ['addRecipes'] },
          { key: 'added', options: ['one', 'several'] },
          { key: 'scroll', options: ['scrolled'] },
          { key: 'tabs', options: ['half', 'away'] },
        ],
        states: [
          { key: 'some', label: 'cookbookSome', path: '/cookbook/{cookbook:weeknight}', needsRecipes: true },
          { key: 'added', label: 'cookbookAdded', path: '/cookbook/{cookbook:weeknight}', knobs: { added: 'one' }, needsRecipes: true },
          { key: 'empty', label: 'cookbookEmpty', path: '/cookbook/{cookbook:empty}', needsRecipes: true },
          { key: 'addRecipes', label: 'addRecipesSheet', path: '/cookbook/{cookbook:empty}', knobs: { sheet: 'addRecipes' }, needsRecipes: true },
          { key: 'selecting', label: 'selecting', path: '/cookbook/{cookbook:weeknight}', knobs: { selecting: 'several' }, needsRecipes: true },
          { key: 'scrolled', label: 'scrolledName', path: '/cookbook/{cookbook:weeknight}', knobs: { scroll: 'scrolled' }, data: 'many', needsRecipes: true },
          { key: 'tabsHalf', label: 'tabsHalf', path: '/cookbook/{cookbook:weeknight}', knobs: { scroll: 'scrolled', tabs: 'half' }, data: 'many', needsRecipes: true },
          { key: 'tabsAway', label: 'tabsAway', path: '/cookbook/{cookbook:weeknight}', knobs: { scroll: 'scrolled', tabs: 'away' }, data: 'many', needsRecipes: true },
          { key: 'gone', label: 'cookbookGone', path: '/cookbook/gone' },
        ],
      },
    ],
  },
  {
    key: 'justCook',
    screens: [
      {
        key: 'justCook',
        route: 'just-cook',
        knobs: [{ key: 'state', options: ['start', 'typing', 'where', 'shop', 'meal', 'interesting', 'why', 'taste', 'thinking', 'waiting', 'ideas', 'changed', 'question', 'once', 'offTopic', 'failed', 'limit'] }],
        states: [
          { key: 'start', label: 'cookStart', path: '/just-cook', knobs: { state: 'start' } },
          { key: 'typing', label: 'cookTyping', path: '/just-cook', knobs: { state: 'typing' } },
          { key: 'where', label: 'cookWhere', path: '/just-cook', knobs: { state: 'where' } },
          { key: 'shop', label: 'cookShop', path: '/just-cook', knobs: { state: 'shop' } },
          { key: 'meal', label: 'cookMeal', path: '/just-cook', knobs: { state: 'meal' } },
          { key: 'interesting', label: 'cookInteresting', path: '/just-cook', knobs: { state: 'interesting' } },
          { key: 'why', label: 'cookWhy', path: '/just-cook', knobs: { state: 'why' } },
          { key: 'taste', label: 'cookTaste', path: '/just-cook', knobs: { state: 'taste' } },
          { key: 'thinking', label: 'cookThinking', path: '/just-cook', knobs: { state: 'thinking' } },
          { key: 'waiting', label: 'cookWaiting', path: '/just-cook', knobs: { state: 'waiting' } },
          { key: 'ideas', label: 'cookIdeas', path: '/just-cook', knobs: { state: 'ideas' } },
          { key: 'changed', label: 'cookChanged', path: '/just-cook', knobs: { state: 'changed' } },
          { key: 'question', label: 'cookQuestion', path: '/just-cook', knobs: { state: 'question' } },
          { key: 'once', label: 'cookOnce', path: '/just-cook', knobs: { state: 'once' } },
          { key: 'offTopic', label: 'cookOffTopic', path: '/just-cook', knobs: { state: 'offTopic' } },
          { key: 'failed', label: 'cookFailed', path: '/just-cook', knobs: { state: 'failed' } },
          { key: 'limit', label: 'cookLimit', path: '/just-cook', knobs: { state: 'limit' } },
        ],
      },
      {
        key: 'cookRecipe',
        route: 'cook/[idea]',
        knobs: [{ key: 'state', options: ['writing', 'saved', 'failed', 'offline', 'limit', 'gone'] }, { key: 'sheet', options: ['groceries'] }],
        states: [
          { key: 'recipe', label: 'ideaRecipe', path: '/cook/atlas-0' },
          { key: 'groceries', label: 'ideaGroceries', path: '/cook/atlas-0', knobs: { sheet: 'groceries' } },
          { key: 'writing', label: 'ideaWriting', path: '/cook/atlas-0', knobs: { state: 'writing' } },
          { key: 'saved', label: 'ideaSaved', path: '/cook/atlas-0', knobs: { state: 'saved' } },
          { key: 'failed', label: 'ideaFailed', path: '/cook/atlas-0', knobs: { state: 'failed' } },
          { key: 'offline', label: 'ideaOffline', path: '/cook/atlas-0', knobs: { state: 'offline' } },
          { key: 'limit', label: 'ideaLimit', path: '/cook/atlas-0', knobs: { state: 'limit' } },
          { key: 'gone', label: 'ideaGone', path: '/cook/atlas-0', knobs: { state: 'gone' } },
        ],
      },
    ],
  },
  {
    key: 'groceries',
    screens: [
      {
        key: 'groceries',
        route: 'groceries',
        knobs: [
          { key: 'line', options: ['typing', 'onList'] },
          { key: 'ticked', options: ['open'] },
          { key: 'row', options: ['crossedOff', 'removed', 'allTicked', 'editing', 'inserting', 'swipe', 'swipeReady'] },
          { key: 'tabs', options: ['half', 'away'] },
        ],
        states: [
          // With no recipes the list is empty too
          { key: 'list', label: 'groceriesList', path: '/groceries' },
          { key: 'empty', label: 'groceriesEmpty', path: '/groceries', data: 'none' },
          { key: 'typing', label: 'groceriesTyping', path: '/groceries', knobs: { line: 'typing' } },
          { key: 'onList', label: 'groceriesOnList', path: '/groceries', knobs: { line: 'onList' } },
          { key: 'editing', label: 'groceriesEditing', path: '/groceries', knobs: { row: 'editing' } },
          { key: 'longList', label: 'groceriesLongList', path: '/groceries', data: 'many', scroll: 'start' },
          // A short list: the recently ticked off folded under their line, with room before the docked line, and Undo over it
          { key: 'short', label: 'groceriesShort', path: '/groceries', data: 'few' },
          { key: 'shortTickedOpen', label: 'groceriesShortTickedOpen', path: '/groceries', data: 'few', knobs: { ticked: 'open' } },
          { key: 'shortUndo', label: 'groceriesShortUndo', path: '/groceries', data: 'few', knobs: { row: 'removed' } },
          { key: 'tickedOpen', label: 'groceriesTickedOpen', path: '/groceries', knobs: { ticked: 'open' } },
          { key: 'allTicked', label: 'groceriesAllTicked', path: '/groceries', knobs: { row: 'allTicked' } },
          { key: 'inserting', label: 'groceriesInserting', path: '/groceries', knobs: { row: 'inserting' } },
          { key: 'crossedOff', label: 'groceriesCrossedOff', path: '/groceries', knobs: { row: 'crossedOff' } },
          { key: 'swipe', label: 'groceriesSwipe', path: '/groceries', knobs: { row: 'swipe' } },
          { key: 'swipeReady', label: 'groceriesSwipeReady', path: '/groceries', knobs: { row: 'swipeReady' } },
          { key: 'undo', label: 'groceriesUndo', path: '/groceries', knobs: { row: 'removed' } },
          { key: 'tabsHalf', label: 'tabsHalf', path: '/groceries', knobs: { tabs: 'half' }, data: 'many' },
          { key: 'tabsAway', label: 'tabsAway', path: '/groceries', knobs: { tabs: 'away' }, data: 'many' },
          { key: 'tabsEnd', label: 'tabsEnd', path: '/groceries', scroll: 'end', knobs: { tabs: 'away' }, data: 'many' },
          { key: 'undoTabsAway', label: 'undoTabsAway', path: '/groceries', knobs: { row: 'removed', tabs: 'away' }, data: 'many' },
        ],
      },
    ],
  },
  {
    key: 'account',
    screens: [
      { key: 'settings', route: 'settings', knobs: [{ key: 'title', options: ['shrunk'] }, { key: 'diet', options: ['none', 'chosen'] }], states: [
          { key: 'start', label: 'start', path: '/settings' },
          { key: 'diet', label: 'foodSet', path: '/settings', knobs: { diet: 'chosen' } },
          { key: 'shrunk', label: 'shrunk', path: '/settings', knobs: { title: 'shrunk' } },
        ] },
      { key: 'signIn', route: 'sign-in', knobs: [{ key: 'step', options: ['code', 'codeWrong'] }], states: [
          { key: 'email', label: 'email', path: '/sign-in' },
          { key: 'code', label: 'signInCode', path: '/sign-in', knobs: { step: 'code' } },
          { key: 'codeWrong', label: 'signInCodeWrong', path: '/sign-in', knobs: { step: 'codeWrong' } },
        ] },
      { key: 'sharing', route: 'sharing', states: [{ key: 'start', label: 'start', path: '/sharing', needsAccount: true }] },
      { key: 'importRecipes', route: 'import-recipes', states: [{ key: 'choose', label: 'chooseFile', path: '/import-recipes' }] },
      { key: 'sentRecipes', route: 'sent-recipes', states: [{ key: 'list', label: 'list', path: '/sent-recipes', needsAccount: true }] },
      {
        key: 'foodPreferences',
        route: 'food-preferences',
        knobs: [{ key: 'diet', options: ['none', 'chosen'] }],
        states: [
          { key: 'empty', label: 'foodNone', path: '/food-preferences' },
          { key: 'set', label: 'foodSet', path: '/food-preferences', knobs: { diet: 'chosen' } },
        ],
      },
      { key: 'grocerySuggestions', route: 'grocery-suggestions', states: [{ key: 'list', label: 'list', path: '/grocery-suggestions' }] },
      {
        key: 'tags',
        route: 'tags',
        knobs: [
          { key: 'sheet', options: ['rename', 'merge'] },
          { key: 'changed', options: ['merged'] },
        ],
        states: [
          { key: 'list', label: 'list', path: '/tags' },
          { key: 'empty', label: 'tagsEmpty', path: '/tags', data: 'none' },
          { key: 'sheet', label: 'tagSheet', path: '/tags', knobs: { sheet: 'rename' }, needsRecipes: true },
          { key: 'merge', label: 'tagMerge', path: '/tags', knobs: { sheet: 'merge' }, needsRecipes: true },
          { key: 'undo', label: 'tagUndo', path: '/tags', knobs: { changed: 'merged' }, needsRecipes: true },
        ],
      },
      {
        key: 'tidyTags',
        route: 'tidy-tags',
        knobs: [{ key: 'show', options: ['reading', 'remove', 'shared', 'merge', 'add', 'newTag', 'last', 'long', 'failed', 'done', 'kept', 'undone', 'nothing', 'offline', 'limit'] }],
        states: [
          { key: 'reading', label: 'tidyReading', path: '/tidy-tags', knobs: { show: 'reading' } },
          { key: 'remove', label: 'tidyRemove', path: '/tidy-tags', knobs: { show: 'remove' } },
          { key: 'shared', label: 'tidyShared', path: '/tidy-tags', knobs: { show: 'shared' } },
          { key: 'merge', label: 'tidyMerge', path: '/tidy-tags', knobs: { show: 'merge' } },
          { key: 'add', label: 'tidyAdd', path: '/tidy-tags', knobs: { show: 'add' } },
          { key: 'newTag', label: 'tidyNewTag', path: '/tidy-tags', knobs: { show: 'newTag' } },
          { key: 'last', label: 'tidyLast', path: '/tidy-tags', knobs: { show: 'last' } },
          { key: 'long', label: 'tidyLong', path: '/tidy-tags', knobs: { show: 'long' } },
          { key: 'failed', label: 'tidyFailed', path: '/tidy-tags', knobs: { show: 'failed' } },
          { key: 'done', label: 'tidyDone', path: '/tidy-tags', knobs: { show: 'done' } },
          { key: 'kept', label: 'tidyKept', path: '/tidy-tags', knobs: { show: 'kept' } },
          { key: 'undone', label: 'tidyUndone', path: '/tidy-tags', knobs: { show: 'undone' } },
          { key: 'nothing', label: 'tidyNothing', path: '/tidy-tags', knobs: { show: 'nothing' } },
          { key: 'offline', label: 'linkOffline', path: '/tidy-tags', knobs: { show: 'offline' } },
          { key: 'limit', label: 'tidyLimit', path: '/tidy-tags', knobs: { show: 'limit' } },
        ],
      },
      { key: 'credits', route: 'credits', states: [{ key: 'list', label: 'list', path: '/credits' }] },
      { key: 'components', route: 'dev/components', states: [{ key: 'all', label: 'all', path: '/dev/components' }] },
    ],
  },
  {
    key: 'links',
    screens: [
      {
        key: 'invite',
        route: 'invite/[token]',
        knobs: [{ key: 'problem', options: ['offline', 'failed'] }],
        states: [
          { key: 'asAnna', label: 'inviteAnna', path: '/test-invite?as=anna', needsTestLogin: true },
          { key: 'dead', label: 'inviteDead', path: '/invite/atlas' },
          { key: 'offline', label: 'inviteOffline', path: '/invite/atlas', knobs: { problem: 'offline' } },
          { key: 'failed', label: 'inviteFailed', path: '/invite/atlas', knobs: { problem: 'failed' } },
        ],
      },
      { key: 'join', route: 'join', states: [{ key: 'question', label: 'joinQuestion', path: '/test-invite?as=anna', needsTestLogin: true }] },
      {
        key: 'sent',
        route: 'sent/[token]',
        knobs: [
          { key: 'visitor', options: ['newcomer', 'regular'] },
          { key: 'save', options: ['saving', 'signIn', 'saved'] },
          { key: 'link', options: ['stopped', 'offline', 'failed'] },
        ],
        states: [
          // What the link opens: a recipe as it was sent, in its shapes
          { key: 'recipe', label: 'sentRecipe', path: '/sent/atlas-sample' },
          { key: 'long', label: 'sentLong', path: '/sent/atlas-sample-long' },
          { key: 'bare', label: 'sentBare', path: '/sent/atlas-sample-bare' },
          // Someone with no recipes yet is shown what the app does: hints on the servings and cooking, and a band
          { key: 'newcomer', label: 'sentNewcomer', path: '/sent/atlas-sample', knobs: { visitor: 'newcomer' } },
          { key: 'newcomerBand', label: 'sentNewcomerBand', path: '/sent/atlas-sample', knobs: { visitor: 'newcomer' }, scroll: 'end' },
          { key: 'anonymous', label: 'sentAnonymous', path: '/sent/atlas-sample-anonymous', knobs: { visitor: 'newcomer' } },
          // Saving it
          { key: 'saving', label: 'sentSaving', path: '/sent/atlas-sample', knobs: { save: 'saving' } },
          { key: 'signIn', label: 'sentSignIn', path: '/sent/atlas-sample', knobs: { save: 'signIn' } },
          { key: 'saved', label: 'sentSaved', path: '/sent/atlas-sample', knobs: { save: 'saved' } },
          { key: 'savedNewcomer', label: 'sentSavedNewcomer', path: '/sent/atlas-sample', knobs: { visitor: 'newcomer', save: 'saved' } },
          // A link that opens no recipe
          { key: 'gone', label: 'sentGone', path: '/sent/atlas' },
          { key: 'stopped', label: 'sentStopped', path: '/sent/atlas-sample', knobs: { link: 'stopped' } },
          { key: 'offline', label: 'sentOffline', path: '/sent/atlas-sample', knobs: { link: 'offline' } },
          { key: 'failed', label: 'sentFailed', path: '/sent/atlas-sample', knobs: { link: 'failed' } },
        ],
      },
    ],
  },
];

/** Routes that are no screens of the app: the atlas itself, the page that sends its frames on, the dev panel, and the extension's popup for its build. */
export const atlasOwnRoutes = ['dev/screens', 'dev/frame', 'dev/inspect', 'dev/extension'];

export function findState(screenKey: string, stateKey: string): { screen: AtlasScreen; state: AtlasState } | null {
  for (const group of atlasGroups) {
    const screen = group.screens.find((candidate) => candidate.key === screenKey);
    const state = screen?.states.find((candidate) => candidate.key === stateKey);
    if (screen && state) return { screen, state };
  }
  return null;
}

/** A state's knobs with their owners: its screen's own, or a component's as written (`recipeForm.sheet`). */
export function knobsOf({ screen, state }: { screen: AtlasScreen; state: AtlasState }): KnobValues {
  return Object.fromEntries(Object.entries(state.knobs ?? {}).map(([knob, value]) => [knob.includes('.') ? knob : `${screen.key}.${knob}`, value]));
}
