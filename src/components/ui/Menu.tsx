import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Dimensions, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { insetFocusRing } from './focusRing';
import { IconButton } from './IconButton';
import { DotsThreeIcon, type Icon } from './icons';
import { menuCard, menuSide } from './menuCard';
import { MenuPopup, type MenuPlace } from './MenuPopup';
import { fillStyle } from './surface';
import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import type { ControlSize } from './size';
import { Text } from './Text';
import { useWindowWidth } from './useCompact';

export type MenuAction = {
  label: string;
  icon?: Icon;
  onPress: () => void;
  destructive?: boolean;
  /**
   * Entries that belong together, e.g. "page" for what changes the page in front of you. A line separates one group from
   * the next; give neighbours the same group. Destructive entries are a group of their own unless they name one, so
   * Delete always sits apart at the end.
   */
  group?: string;
};

function groupOf(action: MenuAction) {
  return action.group ?? (action.destructive ? 'destructive' : '');
}

function startsGroup(action: MenuAction, index: number, actions: MenuAction[]) {
  return index > 0 && groupOf(action) !== groupOf(actions[index - 1]);
}

type Props = {
  /** Accessible name of the trigger button, e.g. "More actions". */
  label: string;
  closeLabel: string;
  actions: MenuAction[];
  /** small: at the end of a list row, as tall as the row's other small controls. row: inside a 36px row (an ingredient). */
  size?: ControlSize | 'row';
  /** muted: quieter, for a menu on every row of a list. */
  tone?: 'default' | 'muted';
  /** At the end of a row: the card ends where its trigger does and lies over the row, wherever on the page the row is. */
  atRowEnd?: boolean;
  /**
   * Beside a tab's title: the card always ends where its trigger does, over the title. Otherwise the title's length and
   * the window's width would decide the side, and one tab's menu would open the other way than the next one's.
   */
  besideTitle?: boolean;
  /** Opens once it has been laid out, without a press: for the screen atlas (`recipe.menu`). */
  startOpen?: boolean;
};

/**
 * Told whether a menu inside is on screen, so the row it belongs to (`MediaRow`) keeps its hover while it is, and it is
 * clear which row the menu is for.
 */
export const MenuOpenContext = createContext<((open: boolean) => void) | null>(null);

/**
 * How long the trigger and its row stay lit after the card has left the screen: until then its backdrop covered them, and
 * the browser only finds out a frame or two later that the mouse is over them again. Without it their hover would blink.
 */
const hoverReturns = 50;
/** The room a card needs before its trigger's end to open that way. */
const rowEndRoom = 320;

/** A "⋯" button that opens a small menu below itself (above where it doesn't fit below), its entries in groups (`MenuAction.group`). Works the same on iOS, Android and web. */
export function Menu({ label, closeLabel, actions, size, tone, atRowEnd = false, besideTitle = false, startOpen }: Props) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const width = useWindowWidth();
  const insets = useSafeAreaInsets();
  const [position, setPosition] = useState<MenuPlace | null>(null);
  const opened = useContext(MenuOpenContext);
  // Lit while the card is on screen, as its backdrop takes the mouse's hover from the trigger and its row
  const [lit, setLit] = useState(false);
  const unlight = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onShownChange = useCallback((shown: boolean) => {
    clearTimeout(unlight.current);
    if (shown) setLit(true);
    else unlight.current = setTimeout(() => setLit(false), hoverReturns);
  }, []);
  // Before the browser paints, so no frame shows the row without its hover
  useLayoutEffect(() => {
    if (!opened || !lit) return;
    opened(true);
    return () => opened(false);
  }, [opened, lit]);

  function open() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      const { place, room } = menuSide({
        top: y,
        height: h,
        rows: actions.length,
        groupLines: actions.filter(startsGroup).length,
        // Read as it opens: watching it would render every row's menu again whenever a phone's keyboard comes up
        window: Dimensions.get('window').height,
        insets,
      });
      // Open towards the side with room, so a trigger near the left edge doesn't push the menu off screen
      const fromLeft = x + w / 2 < width / 2 && !besideTitle && !(atRowEnd && x + w >= rowEndRoom);
      setPosition({ ...place, room, ...(fromLeft ? { left: Math.max(8, x) } : { right: Math.max(8, width - (x + w)) }) });
    });
  }

  // Once the trigger has its place on the page, a moment after it mounts
  const opensAtStart = useRef(startOpen);
  useEffect(() => {
    if (!opensAtStart.current) return;
    const timer = setTimeout(() => open(), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only as it mounts
  }, []);

  function close() {
    setPosition(null);
  }

  function run(action: MenuAction) {
    close();
    // iOS drops an Alert presented while a Modal is still closing, so wait until the card has gone
    setTimeout(action.onPress, Platform.OS === 'ios' ? 300 : 0);
  }

  return (
    <>
      <IconButton ref={trigger} icon={DotsThreeIcon} label={label} onPress={open} size={size} tone={tone} held={lit} />

      <MenuPopup place={position} onClose={close} closeLabel={closeLabel} onShownChange={onShownChange} style={styles.menu}>
        {actions.map((action, index) => (
          <View key={action.label}>
            {/* A line where a new group starts, on its own so it never bends with a row's rounded fill or focus ring */}
            {startsGroup(action, index, actions) ? <View style={menuCard.groupLine} /> : null}
            <MenuItem action={action} onPress={() => run(action)} />
          </View>
        ))}
      </MenuPopup>
    </>
  );
}

function MenuItem({ action, onPress }: { action: MenuAction; onPress: () => void }) {
  const IconComponent = action.icon;
  // The icon is what can be pressed (eucalyptus), the label reads as text; a destructive entry is cherry throughout
  const color = action.destructive ? colors.danger : colors.text;
  const iconColor = action.destructive ? colors.danger : colors.accent;

  return (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessibilityRole="menuitem"
      onPress={withTap(onPress)}
      style={(state) => [menuCard.row, fillStyle(interaction(state))]}
    >
      {IconComponent ? <IconComponent size={16} color={iconColor} /> : null}
      <Text variant="body" color={color} numberOfLines={1}>
        {action.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: { minWidth: 200 },
});
