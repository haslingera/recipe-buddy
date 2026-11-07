import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/theme';

import { Text } from './Text';

/** The green numbered circle in front of a step, in the recipe and in the form. */
export function StepNumber({ number }: { number: number }) {
  return (
    <View style={styles.circle}>
      <Text color={colors.onAccent} style={styles.text}>
        {number}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 18 },
});
