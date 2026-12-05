import { StyleSheet, View } from 'react-native';

import { shadow } from '@/theme';

import { Button } from './Button';
import { useFloatingLayout, useFloatingAside } from './floating';
import { PlusIcon, type Icon } from './icons';

type Props = {
  /** What it adds, e.g. "Add recipe". */
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** Where it sits. A page floats it above the tab bar; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
};

/**
 * A page's add action, floating at the bottom right just above the tab bar: a solid pill with a plus and what it adds
 * ("Add recipe", "Add cookbook"). It is in the same place on every page that has one, so the thumb learns it, and stays
 * put while the page scrolls. Put it in the page's own view after its content, and give the scroll view
 * `useFloatingLayout().room(true)` at its end (`Screen floating="action"` does). It steps aside with the keyboard, and while a `Composer` is docked.
 */
export function FloatingAction({ label, onPress, icon = PlusIcon, placement = 'floating' }: Props) {
  const layout = useFloatingLayout();
  const aside = useFloatingAside();
  const placed = placement === 'floating';
  if (placed && aside) return null;

  const button = <Button label={label} icon={icon} onPress={onPress} fit style={styles.button} />;
  if (!placed) return button;
  return (
    <View pointerEvents="box-none" style={[styles.place, { bottom: layout.actionBottom, right: layout.right }]}>
      {button}
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  button: { ...shadow.floatingAction },
});
