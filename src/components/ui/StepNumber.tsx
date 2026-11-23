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

/** Diameter of the circle, so things in the same column (like a "+" below it) can line up. */
StepNumber.size = 28;

const styles = StyleSheet.create({
  circle: {
    width: StepNumber.size,
    height: StepNumber.size,
    borderRadius: StepNumber.size / 2,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 18 },
});
