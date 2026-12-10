import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { Text } from './Text';

type Props = {
  text: string;
  style?: StyleProp<TextStyle>;
  /** Called with the width the text takes on one line (a little more, as a browser reports it rounded down), again when it changes (a font that arrives later). */
  onWidth: (width: number) => void;
};

/**
 * Measures how wide a text is on one line, unseen: for what grows from or shrinks to nothing (a tab's label folding
 * away), whose own width is no use while it is clipped.
 */
export function MeasureText({ text, style, onWidth }: Props) {
  return (
    <View pointerEvents="none" aria-hidden style={styles.box}>
      <View style={styles.room}>
        <Text style={style} numberOfLines={1} onLayout={(event) => onWidth(Math.ceil(event.nativeEvent.layout.width) + 2)}>
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Takes no room and shows nothing: what is inside it doesn't count either, so a label measured near the window's edge
  // doesn't make the page wider than the window (a browser then scrolled the whole page sideways to show something
  // else, and the page's padding on the left was gone)
  box: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  // Wide enough for any label, so the text takes its own width; the row keeps it from stretching
  room: { width: 400, flexDirection: 'row' },
});
