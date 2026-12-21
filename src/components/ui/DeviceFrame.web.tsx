import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

type Props = {
  /** The page to show, of this app. */
  src: string;
  /** Its accessible name. */
  title: string;
  /** Called with the page's window each time it has loaded (the developer tools talk to the app inside). */
  onLoad?: (window: Window | null) => void;
};

/**
 * A page of the app as a window of the size of its box shows it: it fills whatever room it is given, so the page
 * inside lays itself out for exactly that width and height. The screen atlas puts it in the middle between two
 * columns; dragging a column's edge is how the page is tried at another width. The page inside is live.
 */
export function DeviceFrame({ src, title, onLoad }: Props) {
  return (
    <View style={styles.frame}>
      {createElement('iframe', {
        src,
        title,
        onLoad: onLoad ? (event: { currentTarget: HTMLIFrameElement }) => onLoad(event.currentTarget.contentWindow) : undefined,
        style: { width: '100%', height: '100%', border: 0, display: 'block', background: colors.background },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, minHeight: 0, backgroundColor: colors.background },
});
