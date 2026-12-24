import { StyleSheet, View } from 'react-native';

import { colors, controlHeight, radius } from '@/theme';

type Props = {
  /** Room between the sides of the view it is put in and the control. */
  left: number;
  right: number;
};

/**
 * What is painted behind a control docked over the tabs on a phone (a docked line and its add action, a cookbook's add
 * button, Just cook's Back and Next): the page's color, solid along the control's outline, without a fade. From the
 * control's middle down it goes across the page, and above that up around its round ends and over its top, also between
 * two that stand side by side. Put it in a view that starts at the control's top edge (one `controlHeight` tall) and ends
 * at the window's bottom or below. The tabs alone, and what stands over a control, have `DockBand`.
 */
export function DockOutline({ left, right }: Props) {
  return (
    <>
      <View style={styles.below} />
      <View style={[styles.around, { left, right }]} />
    </>
  );
}

const styles = StyleSheet.create({
  below: { position: 'absolute', left: 0, right: 0, top: controlHeight / 2, bottom: 0, backgroundColor: colors.background },
  around: { position: 'absolute', top: 0, height: controlHeight, borderRadius: radius.pill, backgroundColor: colors.background },
});
