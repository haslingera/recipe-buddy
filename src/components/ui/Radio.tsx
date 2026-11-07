import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** The round selection mark. Only visual: the row around it carries the radio role. */
export function Radio({ selected }: { selected: boolean }) {
  return <View style={[styles.radio, selected && styles.selected]}>{selected ? <View style={styles.dot} /> : null}</View>;
}

const styles = StyleSheet.create({
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderColor: colors.green },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.green },
});
