import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, controlHeight } from '@/theme';

/**
 * What is painted behind a control docked over the page (`PageSubmit`, `AnswerDock`; over the tabs it is `DockOutline`): the page's
 * color, clear at the control's top edge and solid from its bottom edge down. The page stays sharp up to the control and
 * fades out beside its round ends. Put it in a view that starts at the control's top edge (one `controlHeight` tall) and
 * ends at the window's bottom or below. Where something stands over the control, `DockBand` goes behind it all.
 */
export function DockFade() {
  // One gradient per place: several pages, each with its own, are in the document at once
  const id = `dockFade${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <View style={styles.solid} />
      <View style={styles.fade}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="0.35" stopColor={colors.background} stopOpacity={0.4} />
              <Stop offset="0.75" stopColor={colors.background} stopOpacity={0.94} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, top: 0, height: controlHeight },
  // A pixel into the fade's solid end, so no seam shows between them
  solid: { position: 'absolute', left: 0, right: 0, top: controlHeight - 1, bottom: 0, backgroundColor: colors.background },
});
