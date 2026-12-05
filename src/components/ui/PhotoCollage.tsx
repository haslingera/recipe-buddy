import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { BookIcon } from './icons';
import { Photo } from './Photo';

type Props = {
  /** The photos it is made of, in order; only the first four are used. */
  sources: (string | number | null)[];
  /** What it shows, for screen readers. */
  label: string;
};

/**
 * A cover made of several photos (a cookbook's, from its recipes): one fills it, two sit side by side, three or more
 * make a grid of four. It fills the box its parent gives it. Without photos a book stands in.
 */
export function PhotoCollage({ sources, label }: Props) {
  const shown = sources.slice(0, 4);
  if (!shown.length) {
    return (
      <View style={styles.empty} accessibilityLabel={label}>
        <BookIcon size={22} color={colors.muted} />
      </View>
    );
  }
  if (shown.length < 3) {
    return (
      <View style={[styles.fill, styles.row]} accessibilityLabel={label}>
        {shown.map((source, index) => (
          <View key={index} style={styles.cell}>
            <Photo fill source={source} label="" />
          </View>
        ))}
      </View>
    );
  }
  const cells = [...shown, ...Array<null>(4 - shown.length).fill(null)];
  return (
    <View style={styles.grid} accessibilityLabel={label}>
      {[cells.slice(0, 2), cells.slice(2, 4)].map((pair, row) => (
        <View key={row} style={styles.row}>
          {pair.map((source, index) => (
            <View key={index} style={styles.cell}>
              <Photo fill source={source} label="" />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// A hairline of the background between the photos
const gap = 1;

const styles = StyleSheet.create({
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.track },
  fill: StyleSheet.absoluteFill,
  grid: { ...StyleSheet.absoluteFill, gap },
  row: { flex: 1, flexDirection: 'row', gap },
  cell: { flex: 1, backgroundColor: colors.track },
});
