import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { pagePadding, pageTopPadding, pageWidth } from '@/theme';

import { Button } from './Button';
import { useFloatingCondensed, useRegisterFloatingAction } from './floating';
import { IconButton } from './IconButton';
import { PlusIcon, type Icon } from './icons';
import { useCompact } from './useCompact';

type Props = {
  /** What it adds, e.g. "Add recipe". */
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** Where it sits. A page puts it in its view and it finds its place; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** Only the plus, as while the page scrolls down, wherever it is shown, as in the catalog. */
  condensed?: boolean;
  /** As a phone shows it above the tab bar: a full-size round plus that never changes while the page scrolls. */
  round?: boolean;
};

/**
 * A page's add action ("Add recipe", "Add cookbook", "Add item"). It is the kit's own `Button` (the default size, with
 * its plus and what it adds) until the page scrolls down, when it condenses to a small round plus (`IconButton filled`,
 * the label is its accessible name). From 640px it sits at the top of the page, on the title's line at the content's
 * right edge, and stays there while the page scrolls; on a phone it sits at the bottom, above the tab bar and
 * right-aligned, which is easier to reach, as a full-size round plus that keeps its size while the page scrolls
 * (`round`): the page hands it to the `TabBar` (`useRegisterFloatingAction`) while it is in front, and it steps aside
 * with it (keyboard, a docked `Composer`). The page's scroll view leaves room for the bar
 * only (`useFloatingLayout().room()`; `Screen floating` does).
 */
export function FloatingAction({ label, onPress, icon = PlusIcon, placement = 'floating', condensed, round }: Props) {
  if (placement === 'inline') {
    return <ActionButton label={label} onPress={onPress} icon={icon} condensed={condensed} round={round} />;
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
  useRegisterFloatingAction({ label, onPress, icon });
  return null;
}

// On the title's line: the title is 38px tall, the button 48
const titleAlign = 0;

function TopAction({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  const { width } = useWindowDimensions();
  const condensed = useFloatingCondensed();
  // The content is a centered column on a wide window: the button ends on its right edge
  const right = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  return (
    <View pointerEvents="box-none" style={[styles.top, { top: pageTopPadding(width) - titleAlign, right }]}>
      <ActionButton label={label} onPress={onPress} icon={icon} condensed={condensed} />
    </View>
  );
}

/**
 * The button itself, as the page and the tab bar draw it: a `Button`, or once condensed a small filled `IconButton`;
 * `round` (a phone, above the tab bar) is a raised filled `IconButton` of the default size whatever the scrolling.
 */
export function ActionButton({
  label,
  onPress,
  icon = PlusIcon,
  condensed = false,
  round = false,
}: {
  label: string;
  onPress: () => void;
  icon?: Icon;
  condensed?: boolean;
  round?: boolean;
}) {
  if (round) return <IconButton filled flush floating icon={icon} label={label} onPress={onPress} />;
  if (condensed) return <IconButton filled flush size="small" icon={icon} label={label} onPress={onPress} />;
  return <Button fit label={label} icon={icon} onPress={onPress} />;
}

/** Whether a mouse is over the control or the keyboard is on it (React Native Web adds both to the state). */
export function shows(state: unknown): boolean {
  const { hovered, focused } = state as { hovered?: boolean; focused?: boolean };
  return Boolean(hovered || focused);
}

const styles = StyleSheet.create({
  top: { position: 'absolute' },
});
