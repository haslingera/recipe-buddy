import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions } from 'react-native';

import { recipeFiltersCard, spacing } from '@/theme';

import { RecipeFilterScroller, type RecipeFilterRowsProps } from './RecipeFilterRows';

type Props = Omit<RecipeFilterRowsProps, 'onFinding'> & {
  /** Where the card starts in the window: it ends 16 above the window's end, or a tablet's keyboard. */
  top: number;
};

/** What the card with the overview's filters holds from 640px (in a `MenuPopup` without its own padding). */
export function RecipeFiltersCard({ top, ...rows }: Props) {
  const { height } = useWindowDimensions();
  // A tablet's keyboard covers the card's end, where the ingredient field is; the browser says nothing here
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboard(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return <RecipeFilterScroller {...rows} style={[styles.card, { maxHeight: height - keyboard - top - spacing.l }]} contentContainerStyle={styles.rows} />;
}

const styles = StyleSheet.create({
  card: { width: recipeFiltersCard.width },
  rows: { padding: spacing.l },
});
