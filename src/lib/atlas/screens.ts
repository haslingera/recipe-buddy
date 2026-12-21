// What the screen atlas (/dev/screens) can open: every screen of the app, each in the states that change its layout.
// Keep it up to date in the same pull request as the change (CLAUDE.md, UI kit rule 7): a new screen, and any new state
// that changes a screen's layout (an empty state, an error, a sheet), goes in here. `npm test` checks that every route
// in src/app has a screen here, but it can't see a missing state.

/**
 * Where a state opens. `{recipe:full}` and `{cookbook:weeknight}` stand for a made-up recipe or cookbook of the frame's
 * profile (src/lib/atlas/fixtures.ts); with Lena's or Max's recipes, for the first one there.
 */
export type AtlasState = {
  key: string;
  /** Translation key under `atlas.state`. */
  label: string;
  path: string;
  /** A state the screen shows without having to bring it about (an error, an open sheet), see `atlasScene`. */
  scene?: string;
  /** Opens at the end of the page (a band under a long recipe), or at its start (a page that opens at its end, scrolled up). */
  scroll?: 'end' | 'start';
  /** Shown with this much made-up data, whatever is chosen (a long grocery list, a short one, an empty one). */
  data?: 'many' | 'few' | 'none';
  /** Opens the form with an imported draft: from a link (`filled`: with parts RecipeBuddy filled in), or read from this many photos. */
  draft?: 'link' | 'filled' | number;
  /** Photos waiting on the photo import page. */
  photos?: number;
  /** Shown with some recipes even when "None" is chosen, as it is about one of them. */
  needsRecipes?: boolean;
  /** Only means something signed in. */
  needsAccount?: boolean;
  /** Only works where test login is on (pull request previews). */
  needsTestLogin?: boolean;
};

export type AtlasScreen = { key: string; route: string; states: AtlasState[] };
export type AtlasGroup = { key: string; screens: AtlasScreen[] };

export const atlasGroups: AtlasGroup[] = [
  {
    key: 'start',
    screens: [
      {
        key: 'overview',
        route: 'index',
        states: [
          { key: 'list', label: 'list', path: '/' },
          { key: 'queued', label: 'queuedLinks', path: '/', scene: 'queued' },
          { key: 'search', label: 'search', path: '/', scene: 'search', needsRecipes: true },
          { key: 'noMatch', label: 'noMatch', path: '/', scene: 'noMatch', needsRecipes: true },
          { key: 'selecting', label: 'selecting', path: '/', scene: 'select', needsRecipes: true },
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
        states: [
          { key: 'start', label: 'start', path: '/add' },
          { key: 'linkBusy', label: 'linkBusy', path: '/add', scene: 'linkBusy' },
          { key: 'linkNoRecipe', label: 'linkNoRecipe', path: '/add', scene: 'linkNoRecipe' },
          { key: 'linkBlocked', label: 'linkBlocked', path: '/add', scene: 'linkBlocked' },
          { key: 'openPage', label: 'openPage', path: '/add', scene: 'openPage' },
          { key: 'openPageFound', label: 'openPageFound', path: '/add', scene: 'openPageFound' },
          { key: 'openPageReading', label: 'openPageReading', path: '/add', scene: 'openPageReading' },
          { key: 'openPageNoRecipe', label: 'openPageNoRecipe', path: '/add', scene: 'openPageNoRecipe' },
          { key: 'openPageLong', label: 'openPageLong', path: '/add', scene: 'openPageLong' },
          { key: 'openPageBlocked', label: 'openPageBlocked', path: '/add', scene: 'openPageBlocked' },
          { key: 'linkOffline', label: 'linkOffline', path: '/add', scene: 'linkOffline' },
          { key: 'copiedLink', label: 'copiedLink', path: '/add', scene: 'copiedLink' },
          { key: 'pasteSheet', label: 'pasteSheet', path: '/add', scene: 'pasteSheet' },
        ],
      },
      {
        key: 'fromPhoto',
        route: 'from-photo',
        states: [
          { key: 'empty', label: 'noPhotos', path: '/from-photo' },
          { key: 'onePhoto', label: 'onePhoto', path: '/from-photo', photos: 1 },
          { key: 'full', label: 'fourPhotos', path: '/from-photo', photos: 4 },
          { key: 'pasteFull', label: 'pasteFull', path: '/from-photo', photos: 4, scene: 'pasteFull' },
          { key: 'reading', label: 'reading', path: '/from-photo', photos: 2, scene: 'photoReading' },
          { key: 'noRecipe', label: 'photoNoRecipe', path: '/from-photo', photos: 2, scene: 'photoNoRecipe' },
          { key: 'photo', label: 'photoOpen', path: '/from-photo', photos: 4, scene: 'photo' },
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
          { key: 'pasteSheet', label: 'coverPasteSheet', path: '/recipe/new', scene: 'coverPasteSheet' },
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
        states: [
          { key: 'full', label: 'recipeFull', path: '/recipe/{recipe:full}', needsRecipes: true },
          { key: 'bare', label: 'recipeBare', path: '/recipe/{recipe:bare}', needsRecipes: true },
          { key: 'long', label: 'recipeLong', path: '/recipe/{recipe:long}', needsRecipes: true },
          { key: 'pot', label: 'recipePot', path: '/recipe/{recipe:plain}', needsRecipes: true },
          { key: 'scrolled', label: 'scrolledName', path: '/recipe/{recipe:full}', scene: 'scrolled', needsRecipes: true },
          { key: 'cooking', label: 'cooking', path: '/recipe/{recipe:long}', scene: 'cooking', needsRecipes: true },
          { key: 'cookingTicked', label: 'cookingTicked', path: '/recipe/{recipe:long}', scene: 'cookingTicked', needsRecipes: true },
          { key: 'timer', label: 'timer', path: '/recipe/{recipe:long}', scene: 'timer', needsRecipes: true },
          { key: 'timerUp', label: 'timerUp', path: '/recipe/{recipe:long}', scene: 'timerUp', needsRecipes: true },
          { key: 'timerChip', label: 'timerChip', path: '/recipe/{recipe:long}', scene: 'timerChip', needsRecipes: true },
          { key: 'timerChips', label: 'timerChips', path: '/recipe/{recipe:long}', scene: 'timerChips', needsRecipes: true },
          { key: 'nutritionFromPage', label: 'nutritionFromPage', path: '/recipe/{recipe:shakshuka}', needsRecipes: true },
          { key: 'nutritionPerIngredient', label: 'nutritionPerIngredient', path: '/recipe/{recipe:full}', scene: 'nutritionPerIngredient', needsRecipes: true },
          { key: 'nutritionWorking', label: 'nutritionWorking', path: '/recipe/{recipe:full}', scene: 'nutritionWorking', needsRecipes: true },
          { key: 'translating', label: 'translating', path: '/recipe/{recipe:full}', scene: 'translating', needsRecipes: true },
          { key: 'translated', label: 'translated', path: '/recipe/{recipe:full}', scene: 'translated', needsRecipes: true },
          { key: 'notes', label: 'notesSheet', path: '/recipe/{recipe:full}', scene: 'notes', needsRecipes: true },
          { key: 'cookbooks', label: 'cookbooksSheet', path: '/recipe/{recipe:full}', scene: 'cookbooks', needsRecipes: true },
          { key: 'send', label: 'sendSheet', path: '/recipe/{recipe:full}', scene: 'send', needsRecipes: true, needsAccount: true },
          { key: 'menu', label: 'recipeMenu', path: '/recipe/{recipe:full}', scene: 'menu', needsRecipes: true },
          { key: 'delete', label: 'deleteSheet', path: '/recipe/{recipe:full}', scene: 'delete', needsRecipes: true },
          { key: 'groceries', label: 'grocerySheet', path: '/recipe/{recipe:full}', scene: 'groceries', needsRecipes: true },
          { key: 'photo', label: 'photoOpen', path: '/recipe/{recipe:full}', scene: 'photo', needsRecipes: true },
          { key: 'photoZoomed', label: 'photoZoomed', path: '/recipe/{recipe:full}', scene: 'photoZoomed', needsRecipes: true },
          { key: 'gone', label: 'recipeGone', path: '/recipe/gone' },
        ],
      },
      {
        key: 'editRecipe',
        route: 'recipe/edit/[id]',
        states: [
          { key: 'full', label: 'recipeFull', path: '/recipe/edit/{recipe:full}', needsRecipes: true },
          { key: 'long', label: 'recipeLong', path: '/recipe/edit/{recipe:long}', needsRecipes: true },
          { key: 'unsaved', label: 'unsavedSheet', path: '/recipe/edit/{recipe:full}', scene: 'unsaved', needsRecipes: true },
          { key: 'photo', label: 'photoOpen', path: '/recipe/edit/{recipe:full}', scene: 'photo', needsRecipes: true },
          { key: 'coverReplaced', label: 'coverReplaced', path: '/recipe/edit/{recipe:full}', scene: 'coverReplaced', needsRecipes: true },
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
        states: [
          { key: 'list', label: 'list', path: '/cookbooks' },
          { key: 'selecting', label: 'selecting', path: '/cookbooks', scene: 'select' },
          { key: 'search', label: 'search', path: '/cookbooks', scene: 'search' },
          { key: 'noMatch', label: 'noMatch', path: '/cookbooks', scene: 'noMatch' },
          { key: 'deleteSeveral', label: 'deleteCookbooks', path: '/cookbooks', scene: 'deleteSeveral' },
        ],
      },
      {
        key: 'cookbook',
        route: 'cookbook/[id]',
        states: [
          { key: 'some', label: 'cookbookSome', path: '/cookbook/{cookbook:weeknight}', needsRecipes: true },
          { key: 'added', label: 'cookbookAdded', path: '/cookbook/{cookbook:weeknight}', scene: 'added', needsRecipes: true },
          { key: 'empty', label: 'cookbookEmpty', path: '/cookbook/{cookbook:empty}', needsRecipes: true },
          { key: 'addRecipes', label: 'addRecipesSheet', path: '/cookbook/{cookbook:empty}', scene: 'addRecipes', needsRecipes: true },
          { key: 'selecting', label: 'selecting', path: '/cookbook/{cookbook:weeknight}', scene: 'select', needsRecipes: true },
          { key: 'scrolled', label: 'scrolledName', path: '/cookbook/{cookbook:weeknight}', scene: 'scrolled', data: 'many', needsRecipes: true },
          { key: 'gone', label: 'cookbookGone', path: '/cookbook/gone' },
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
        states: [
          // With no recipes the list is empty too
          { key: 'list', label: 'groceriesList', path: '/groceries' },
          { key: 'empty', label: 'groceriesEmpty', path: '/groceries', data: 'none' },
          { key: 'typing', label: 'groceriesTyping', path: '/groceries', scene: 'typing' },
          { key: 'onList', label: 'groceriesOnList', path: '/groceries', scene: 'onList' },
          { key: 'editing', label: 'groceriesEditing', path: '/groceries', scene: 'editing' },
          { key: 'longList', label: 'groceriesLongList', path: '/groceries', data: 'many', scroll: 'start' },
          // A short list: the recently ticked off folded under their line, with room before the docked line, and Undo over it
          { key: 'short', label: 'groceriesShort', path: '/groceries', data: 'few' },
          { key: 'shortTickedOpen', label: 'groceriesShortTickedOpen', path: '/groceries', data: 'few', scene: 'tickedOpen' },
          { key: 'shortUndo', label: 'groceriesShortUndo', path: '/groceries', data: 'few', scene: 'undo' },
          { key: 'tickedOpen', label: 'groceriesTickedOpen', path: '/groceries', scene: 'tickedOpen' },
          { key: 'allTicked', label: 'groceriesAllTicked', path: '/groceries', scene: 'allTicked' },
          { key: 'inserting', label: 'groceriesInserting', path: '/groceries', scene: 'inserting' },
          { key: 'crossedOff', label: 'groceriesCrossedOff', path: '/groceries', scene: 'crossedOff' },
          { key: 'swipe', label: 'groceriesSwipe', path: '/groceries', scene: 'swipe' },
          { key: 'swipeReady', label: 'groceriesSwipeReady', path: '/groceries', scene: 'swipeReady' },
          { key: 'undo', label: 'groceriesUndo', path: '/groceries', scene: 'undo' },
        ],
      },
    ],
  },
  {
    key: 'account',
    screens: [
      { key: 'settings', route: 'settings', states: [
          { key: 'start', label: 'start', path: '/settings' },
          { key: 'shrunk', label: 'shrunk', path: '/settings', scene: 'shrunk' },
        ] },
      { key: 'signIn', route: 'sign-in', states: [{ key: 'email', label: 'email', path: '/sign-in' }] },
      { key: 'sharing', route: 'sharing', states: [{ key: 'start', label: 'start', path: '/sharing', needsAccount: true }] },
      { key: 'importRecipes', route: 'import-recipes', states: [{ key: 'choose', label: 'chooseFile', path: '/import-recipes' }] },
      { key: 'sentRecipes', route: 'sent-recipes', states: [{ key: 'list', label: 'list', path: '/sent-recipes', needsAccount: true }] },
      { key: 'grocerySuggestions', route: 'grocery-suggestions', states: [{ key: 'list', label: 'list', path: '/grocery-suggestions' }] },
      {
        key: 'tags',
        route: 'tags',
        states: [
          { key: 'list', label: 'list', path: '/tags' },
          { key: 'empty', label: 'tagsEmpty', path: '/tags', data: 'none' },
          { key: 'sheet', label: 'tagSheet', path: '/tags', scene: 'tagSheet', needsRecipes: true },
          { key: 'merge', label: 'tagMerge', path: '/tags', scene: 'tagMerge', needsRecipes: true },
          { key: 'undo', label: 'tagUndo', path: '/tags', scene: 'tagUndo', needsRecipes: true },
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
        states: [
          { key: 'asAnna', label: 'inviteAnna', path: '/test-invite?as=anna', needsTestLogin: true },
          { key: 'dead', label: 'inviteDead', path: '/invite/atlas' },
          { key: 'offline', label: 'inviteOffline', path: '/invite/atlas', scene: 'offline' },
          { key: 'failed', label: 'inviteFailed', path: '/invite/atlas', scene: 'failed' },
        ],
      },
      { key: 'join', route: 'join', states: [{ key: 'question', label: 'joinQuestion', path: '/test-invite?as=anna', needsTestLogin: true }] },
      {
        key: 'sent',
        route: 'sent/[token]',
        states: [
          // What the link opens: a recipe as it was sent, in its shapes
          { key: 'recipe', label: 'sentRecipe', path: '/sent/atlas-sample' },
          { key: 'long', label: 'sentLong', path: '/sent/atlas-sample-long' },
          { key: 'bare', label: 'sentBare', path: '/sent/atlas-sample-bare' },
          // Someone with no recipes yet is shown what the app does: hints on the servings and cooking, and a band
          { key: 'newcomer', label: 'sentNewcomer', path: '/sent/atlas-sample', scene: 'newcomer' },
          { key: 'newcomerBand', label: 'sentNewcomerBand', path: '/sent/atlas-sample', scene: 'newcomer', scroll: 'end' },
          { key: 'anonymous', label: 'sentAnonymous', path: '/sent/atlas-sample-anonymous', scene: 'newcomer' },
          // Saving it
          { key: 'saving', label: 'sentSaving', path: '/sent/atlas-sample', scene: 'saving' },
          { key: 'signIn', label: 'sentSignIn', path: '/sent/atlas-sample', scene: 'signIn' },
          { key: 'saved', label: 'sentSaved', path: '/sent/atlas-sample', scene: 'saved' },
          { key: 'savedNewcomer', label: 'sentSavedNewcomer', path: '/sent/atlas-sample', scene: 'savedNewcomer' },
          // A link that opens no recipe
          { key: 'gone', label: 'sentGone', path: '/sent/atlas' },
          { key: 'stopped', label: 'sentStopped', path: '/sent/atlas-sample', scene: 'stopped' },
          { key: 'offline', label: 'sentOffline', path: '/sent/atlas-sample', scene: 'offline' },
          { key: 'failed', label: 'sentFailed', path: '/sent/atlas-sample', scene: 'failed' },
        ],
      },
    ],
  },
];

/** Routes that are no screens to look at: the atlas itself and the page that sends its frames on. */
export const atlasOwnRoutes = ['dev/screens', 'dev/frame'];

export function findState(screenKey: string, stateKey: string): { screen: AtlasScreen; state: AtlasState } | null {
  for (const group of atlasGroups) {
    const screen = group.screens.find((candidate) => candidate.key === screenKey);
    const state = screen?.states.find((candidate) => candidate.key === stateKey);
    if (screen && state) return { screen, state };
  }
  return null;
}
