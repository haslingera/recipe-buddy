import { tabs as allTabs } from '@/lib/tabs';
import { colors, compactBelow, floating, radius, textStyles, titlePlace } from '@/theme';

// Where the sheet starts on a tab's page, as `useShrinkingTitleSize` has it once the app runs
const sheetTop = (windowWidth: number) => {
  const { top, under } = titlePlace(windowWidth);
  return `calc(${top + textStyles.title.lineHeight + under}px + env(safe-area-inset-top, 0px))`;
};
// The tabs' bottom edge, and the sheet's end over them, as `useFloatingLayout` and `TabBar` have them
const tabsBottom = `calc(${floating.bottom}px + min(env(safe-area-inset-bottom, 0px), ${floating.gestureBar}px))`;
const sheetEnd = `calc(${tabsBottom} + ${floating.barHeight + floating.gap}px)`;

// The server can't know who turned Just cook on (Settings › Beta)
const tabs = allTabs.filter((each) => each.key !== 'justCook');

/** The mark in each tab's place, about its icon's size. */
const mark = { width: 44, height: 32 };

// Closer together in a window too narrow for them, by the tab bar's own rule (`tabGapFor`)
const tabRoom = `(100vw - ${tabs.length * floating.tabWidth}px) / ${tabs.length + 1}`;

// Plain CSS with media queries, not the kit's hooks: the server writes this before any window is known, so the browser
// has to pick the measures itself
const css = `
.opening { position: absolute; inset: 0; overflow: hidden; background-color: ${colors.frame}; }
.opening-sheet { position: absolute; left: 0; right: 0; bottom: ${sheetEnd}; top: ${sheetTop(0)}; background-color: ${colors.background}; border-radius: ${radius.sheet}px; }
.opening-tabs { position: absolute; left: 0; right: 0; bottom: ${tabsBottom}; height: ${floating.barHeight}px; display: flex; align-items: center; justify-content: center; gap: clamp(0px, ${tabRoom}, ${floating.tabGap}px); gap: clamp(0px, round(down, ${tabRoom}, 1px), ${floating.tabGap}px); }
.opening-tab { width: ${floating.tabWidth}px; display: flex; justify-content: center; }
.opening-tab::before { content: ''; width: ${mark.width}px; height: ${mark.height}px; border-radius: ${radius.pill}px; background-color: ${colors.framePressedFill}; }
@media (min-width: ${compactBelow}px) { .opening-sheet { top: ${sheetTop(compactBelow)}; } }
`;

/**
 * What the web app shows until it runs (its code and fonts are still loading): the page it opens on, empty. On a tab's
 * page (`tab`) the sheet and a quiet mark for each tab are where they will be, so nothing moves when the app takes over;
 * any other page is only the frame, as where its sheet starts depends on what it shows. It says nothing and doesn't
 * move, as it is gone in a moment. Written by the server, so it is there before any code.
 */
export function OpeningPage({ tab }: { tab: boolean }) {
  return (
    <div className="opening" aria-hidden>
      <style>{css}</style>
      {tab ? (
        <>
          <div className="opening-sheet" />
          <div className="opening-tabs">
            {tabs.map((each) => (
              <div key={each.key} className="opening-tab" />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
