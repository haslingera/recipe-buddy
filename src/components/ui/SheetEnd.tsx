import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { SheetCorners } from './SheetCorners';

/**
 * The end of the page's sheet over the tabs: the frame, `height` tall, with the sheet's two round bottom corners above
 * it, so the page scrolling on behind is cut at the sheet's edge and nothing fades. `TabBar` draws it over the page and
 * moves it out of the window with the tabs. It is as tall as its corners and the frame together, so nothing of it sticks
 * out of it (Android).
 */
export function SheetEnd({ height }: { height: number }) {
  return (
    <View pointerEvents="box-none" style={{ height: height + SheetCorners.size }}>
      <SheetCorners end />
      {/* The frame takes the presses: what the page has behind it can't be seen, so it isn't pressed either */}
      <View style={[styles.frame, { height }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.frame },
});
