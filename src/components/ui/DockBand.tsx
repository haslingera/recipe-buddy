import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, floating } from '@/theme';

/**
 * What is painted behind the tabs alone, behind what stands over a docked control (chips, a switch), and behind a docked line from
 * 640px (`TabBar`, `DockedLine`, `AnswerDock`; a control alone on a phone has `DockOutline`): the page's color, solid over the whole view it is
 * put in, with a short fade (`floating.fade`) on top of that view, so the page scrolling on behind fades out rather than
 * being cut off.
 */
export function DockBand() {
  // One gradient per band: several pages, each with its own, are in the document at once. An id of letters and digits
  // alone, as it is named in a `url(#…)`
  const id = `dockBand${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <View style={styles.solid} />
      <View style={styles.fade}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            {/* Nearly solid over its first 6px, so a row is gone before it reaches what the band is behind */}
            <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
              <Stop offset="0.25" stopColor={colors.background} stopOpacity={0.94} />
              <Stop offset="0.65" stopColor={colors.background} stopOpacity={0.4} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  solid: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  // A pixel into the solid part, so no seam shows between them
  fade: { position: 'absolute', left: 0, right: 0, top: -floating.fade, height: floating.fade + 1 },
});
