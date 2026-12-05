import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

type Props = {
  /** What it divides, read out as its name ("Resize the list"). */
  label: string;
  /** A drag began: the widths to measure from are the ones now. */
  onDragStart: () => void;
  /** How far the pointer has moved since the drag began, to the right (negative: left). */
  onDrag: (distance: number) => void;
  /** A step with the arrow keys, to the right (negative: left). */
  onNudge: (distance: number) => void;
};

/** The line between two panes of `Panes`. It can only be dragged on the web (Splitter.web.tsx); elsewhere it is a line. */
export function Splitter(_props: Props) {
  return <View style={styles.line} />;
}

const styles = StyleSheet.create({
  line: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
});
