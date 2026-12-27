import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { pageSide, pageTopPadding, spacing } from '@/theme';

import { lineEndPull } from './BackLine';
import { Button } from './Button';
import { FadeUnderLine } from './CollapsingTitle';
import { HeaderActions } from './HeaderActions';
import { useRegisterFloatingAction } from './floating';
import { PlusIcon, type Icon } from './icons';
import { useCompact, useWindowWidth } from './useCompact';

type Props = {
  /** What it adds, e.g. "Add recipe". */
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** Where it sits. A page puts it in its view and it finds its place; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** As a phone shows it above the tab bar: across the row and floating. */
  fullSize?: boolean;
};

/**
 * A page's add action ("Add recipe", "Add cookbook", "Add item"). It is the kit's own `Button` (the default size, with
 * its plus and what it adds). From 640px it sits at the top of the page, on the title's line at the content's
 * right edge, as part of the page (in its scroll view's content), scrolling away with the title; on a phone it sits at the bottom, across the row above the
 * tabs and floating, which is easier to reach, dropping into the tabs' place while they are away: the page hands it to the `TabBar` (`useRegisterFloatingAction`) while it is in front, and it steps aside
 * with it (keyboard, a docked `Composer`). The page's scroll view leaves room for the bar and, on a phone, the
 * button's row above it, so the last row never sits under it (`useFloatingLayout().room('action')`; `Screen floating` does).
 */
export function FloatingAction({ label, onPress, icon = PlusIcon, placement = 'floating', fullSize }: Props) {
  if (placement === 'inline') {
    return <ActionButton label={label} onPress={onPress} icon={icon} fullSize={fullSize} />;
  }
  return <PageAction label={label} onPress={onPress} icon={icon} />;
}

function PageAction({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  const compact = useCompact();
  return compact ? (
    <Handover label={label} onPress={onPress} icon={icon} />
  ) : (
    <TopAction label={label} onPress={onPress} icon={icon} />
  );
}

function Handover({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  // A page that hands its action over has it shown, also where its docked line usually has the plus (an empty Recipes)
  useRegisterFloatingAction({ label, onPress, icon }, true);
  return null;
}

// On the title's line: the title is 38px tall, the button 48
const titleAlign = 0;

function TopAction({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  return (
    <TopPlace>
      {/* Under a back-to line it fades out with the title, so the bar never cuts it */}
      <FadeUnderLine>
        <ActionButton label={label} onPress={onPress} icon={icon} />
      </FadeUnderLine>
    </TopPlace>
  );
}

/**
 * On the title's line at the content's right edge, where the add button sits from 640px. It is part of the page: the
 * page puts it in its scroll view's content (`Screen` does), so it scrolls away with the title.
 */
function TopPlace({ children }: { children: ReactNode }) {
  const width = useWindowWidth();
  return (
    <View pointerEvents="box-none" style={[styles.top, { top: pageTopPadding(width) - titleAlign, right: pageSide(width) }]}>
      {children}
    </View>
  );
}

/**
 * From 640px, a small copy of a page's main button (its add button, a form's Save) at the end of its back-to line once
 * the large title, and the button on its line with it, has scrolled under the line, so it stays in reach. The page puts
 * it in its `Screen header`'s `joinedTrailing` (`Screen action` does this itself), which fades it in with the page's name.
 */
export function LineCopy({ label, onPress, icon, hint, busy, last }: { label: string; onPress: () => void; icon?: Icon; hint?: string; busy?: boolean; last?: boolean }) {
  // Centred on the line, also beside the taller ⋯ (a fitted button aligns itself to the start). `last`: nothing after it,
  // so it takes back the room the line pulls its end out by for a ⋯'s icon, and ends on the content's edge
  return <Button fit size="small" icon={icon} label={label} hint={hint} onPress={onPress} busy={busy} disabled={busy} style={[styles.lineCopy, last && styles.lineCopyLast]} />;
}

/** Narrower than this window, "Select all" (or none) beside the count is one word ("12 ausgewählt" fits from here on). */
const shortBelow = 420;

export type SelectionProps = {
  /** Everything the list shows is selected: the first button then selects none. */
  allSelected: boolean;
  onToggleAll: () => void;
  onCancel: () => void;
  selectAllLabel: string;
  selectNoneLabel: string;
  /** The same in a word, shown on a narrow phone, where the count of what is selected has no room beside them otherwise. */
  selectAllShort: string;
  selectNoneShort: string;
  cancelLabel: string;
  /**
   * Where it sits. From 640px a page puts it in its view and it takes the add button's place; the catalog shows it in
   * place (`inline`); on a phone a page's back-to line has the two as small text buttons at its end (`line`).
   */
  placement?: 'floating' | 'inline' | 'line';
};

/** "Select all" (or none) and Cancel as a phone has them: small text buttons on the line of the count. */
export function PhoneSelection({ allSelected, onToggleAll, onCancel, selectAllLabel, selectNoneLabel, selectAllShort, selectNoneShort, cancelLabel }: SelectionProps) {
  const short = useWindowWidth() < shortBelow;
  const label = allSelected ? selectNoneLabel : selectAllLabel;
  return (
    <>
      <Button variant="text" size="small" fit label={short ? (allSelected ? selectNoneShort : selectAllShort) : label} accessibilityLabel={label} onPress={onToggleAll} />
      <Button variant="text" size="small" fit label={cancelLabel} onPress={onCancel} />
    </>
  );
}

/**
 * While several rows of a list are selected, from 640px: "Select all" (or none) and Cancel where the page's add button
 * was, on the title's line, so nothing on the page moves. On a phone the navigation bar holds the two instead (the
 * page puts them there), and this shows nothing.
 */
export function SelectionControls({ placement = 'floating', ...selection }: SelectionProps) {
  const { allSelected, onToggleAll, onCancel, selectAllLabel, selectNoneLabel, cancelLabel } = selection;
  const compact = useCompact();
  const controls = (
    <View style={styles.selection}>
      <Button fit variant="text" label={allSelected ? selectNoneLabel : selectAllLabel} onPress={onToggleAll} />
      <Button fit variant="secondary" label={cancelLabel} onPress={onCancel} />
    </View>
  );
  if (placement === 'inline') return controls;
  if (placement === 'line')
    return (
      <View style={styles.selection}>
        <PhoneSelection {...selection} />
      </View>
    );
  if (compact) return null;
  return <TopPlace>{controls}</TopPlace>;
}

/**
 * The button itself, as the page and the tab bar draw it: a `Button`; `fullSize` (a phone, above the tab bar) spans the
 * row it is in and floats (`Button floating`).
 */
export function ActionButton({
  label,
  onPress,
  icon = PlusIcon,
  fullSize = false,
}: {
  label: string;
  onPress: () => void;
  icon?: Icon;
  fullSize?: boolean;
}) {
  return <Button fit={!fullSize} floating={fullSize} label={label} icon={icon} onPress={onPress} />;
}

/** Whether a mouse is over the control or the keyboard is on it (React Native Web adds both to the state). */
export function shows(state: unknown): boolean {
  const { hovered, focused } = state as { hovered?: boolean; focused?: boolean };
  return Boolean(hovered || focused);
}

/**
 * The navigation bar's buttons while selecting on a phone, for a page's `Stack.Screen` options: Cancel where the back
 * button was, Select all (or none) at the right end, the count as the title (the page sets it). Without a selection,
 * or from 640px, nothing changes.
 */
type BarSlot = ((props: never) => ReactNode) | undefined;

export function selectionBarOptions<Restore extends { headerLeft?: BarSlot; headerRight?: BarSlot; gestureEnabled: boolean }>(
  selection: SelectionProps | null,
  compact: boolean,
  /**
   * What the bar has when not selecting, to put back once the selection ends: a page's options are only ever merged,
   * so Cancel and Select all would otherwise stay.
   */
  restore: Restore,
) {
  if (!selection || !compact) return { headerRight: undefined, ...restore };
  return {
    headerLeft: () => (
      <HeaderActions side="left">
        <Button variant="text" size="small" fit label={selection.cancelLabel} onPress={selection.onCancel} />
      </HeaderActions>
    ),
    headerRight: () => (
      <HeaderActions>
        <Button
          variant="text"
          size="small"
          fit
          label={selection.allSelected ? selection.selectNoneLabel : selection.selectAllLabel}
          onPress={selection.onToggleAll}
        />
      </HeaderActions>
    ),
    // Swiping back would leave the page instead of ending the selection
    gestureEnabled: false,
  };
}

const styles = StyleSheet.create({
  lineCopy: { alignSelf: 'center' },
  lineCopyLast: { marginEnd: lineEndPull },
  top: { position: 'absolute' },
  selection: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
});
