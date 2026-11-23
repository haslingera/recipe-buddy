import { StyleSheet, Switch, View } from 'react-native';

import { colors } from '@/theme';

import { Text } from './Text';

/** A labelled on/off switch. */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderStrong, true: colors.accent }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.borderStrong}
        // Web only (React Native Web defaults to teal)
        {...{ activeThumbColor: colors.surface }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
