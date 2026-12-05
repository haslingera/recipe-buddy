import { StyleSheet, View } from 'react-native';

import { colors, fonts, motion, radius } from '@/theme';

import { Appear } from './Appear';
import { Text } from './Text';

/**
 * A small label that names a control that shows only an icon (a condensed tab), right above it. Put it inside the
 * control and show it while the control is hovered or has keyboard focus; it comes in at once, nobody should wait for it.
 * Never on touch, where there is no hover.
 */
export function TooltipBubble({ label }: { label: string }) {
  return (
    <View pointerEvents="none" style={styles.place}>
      <Appear distance={4} duration={motion.quick}>
        <View style={styles.bubble}>
          <Text style={styles.text} color={colors.onAccent} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centered above its control, whatever the label's width
  place: {
    position: 'absolute',
    bottom: '100%',
    left: '50%',
    width: 240,
    marginLeft: -120,
    marginBottom: 10,
    alignItems: 'center',
  },
  bubble: {
    backgroundColor: colors.text,
    borderRadius: radius.small - 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 16 },
});
